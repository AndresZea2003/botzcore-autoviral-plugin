//! La carpeta de recursos de un proyecto: las referencias que la persona deja y lo que hacen sus bots. Los archivos se guardan aquí, enteros,
//! en este equipo; cómo se llaman y de qué van lo sabe la página, que los guarda con los datos del canal.
//!
//!   keep {profile, id, data, from}   un trozo; el último, con `last`, lo da por bueno
//!   give {profile, id, from}         un trozo de vuelta, y cuánto pesa
//!   drop {profile, id}

use std::path::{Path, PathBuf};

use serde_json::{Value, json};

/// Lo más que pesa uno, y lo que se da de una vez: por la línea de botzcore no cabe más de un mega.
const LARGEST: u64 = 300 * 1024 * 1024;
const PART: u64 = 480 * 1024;

fn place(folder: &Path, profile: &str, said: &Value) -> Result<PathBuf, String> {
    let id = said["id"].as_str().filter(|id| (6..=64).contains(&id.len()) && id.bytes().all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')).ok_or("Falta qué recurso es.")?;
    Ok(folder.join("recursos").join(profile).join(id))
}

pub fn keep(folder: &Path, profile: &str, said: &Value) -> Result<Value, String> {
    use std::io::Write;
    let at = place(folder, profile, said)?;
    let coming = at.with_extension("viene");
    let from = said["from"].as_u64().unwrap_or(0);
    let failed = |_| "No se pudo guardar en este equipo.".to_owned();
    std::fs::create_dir_all(at.parent().unwrap_or(folder)).map_err(failed)?;
    if from == 0 {
        let _ = std::fs::remove_file(&coming);
    }
    let had = std::fs::metadata(&coming).map_or(0, |one| one.len());
    if had != from {
        return Err("Ese archivo no llegó entero. Inténtalo otra vez.".into());
    }
    let data = bytes(said["data"].as_str().unwrap_or_default());
    if had + data.len() as u64 > LARGEST {
        let _ = std::fs::remove_file(&coming);
        return Err("Pesa demasiado: caben hasta 300 MB.".into());
    }
    std::fs::OpenOptions::new().create(true).append(true).open(&coming).and_then(|mut to| to.write_all(&data)).map_err(failed)?;
    if said["last"] == true {
        std::fs::rename(&coming, &at).map_err(failed)?;
    }
    Ok(json!({ "has": had + data.len() as u64 }))
}

pub fn give(folder: &Path, profile: &str, said: &Value) -> Result<Value, String> {
    use std::io::{Read, Seek, SeekFrom};
    let at = place(folder, profile, said)?;
    let Ok(mut file) = std::fs::File::open(&at) else { return Ok(json!({ "gone": true })) };
    let size = file.metadata().map_or(0, |one| one.len());
    let mut data = Vec::new();
    file.seek(SeekFrom::Start(said["from"].as_u64().unwrap_or(0))).and_then(|_| file.take(PART).read_to_end(&mut data)).map_err(|_| "No se pudo leer ese archivo.")?;
    Ok(json!({ "size": size, "data": text(&data) }))
}

pub fn lose(folder: &Path, profile: &str, said: &Value) -> Result<Value, String> {
    let _ = std::fs::remove_file(place(folder, profile, said)?);
    Ok(json!({ "gone": true }))
}

const LETTERS: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

fn text(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for part in bytes.chunks(3) {
        let all = (u32::from(part[0]) << 16) | (u32::from(*part.get(1).unwrap_or(&0)) << 8) | u32::from(*part.get(2).unwrap_or(&0));
        for at in 0..4 {
            out.push(if at <= part.len() { LETTERS[(all >> (18 - 6 * at)) as usize & 63] as char } else { '=' });
        }
    }
    out
}

pub fn bytes(text: &str) -> Vec<u8> {
    let mut out = Vec::with_capacity(text.len() / 4 * 3);
    let (mut held, mut bits) = (0u32, 0u8);
    for letter in text.bytes() {
        let six = match letter {
            b'A'..=b'Z' => letter - b'A',
            b'a'..=b'z' => letter - b'a' + 26,
            b'0'..=b'9' => letter - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            _ => continue,
        };
        held = (held << 6) | u32::from(six);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((held >> bits) as u8);
            held &= (1 << bits) - 1;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lo_que_va_y_vuelve_es_lo_mismo() {
        for size in [0usize, 1, 2, 3, 4, 255, 1000] {
            let data: Vec<u8> = (0..size).map(|n| (n * 7 % 256) as u8).collect();
            assert_eq!(bytes(&text(&data)), data);
        }
        assert_eq!(text(b"hola"), "aG9sYQ==");
    }

    #[test]
    fn cada_proyecto_tiene_lo_suyo_y_nada_sale_de_su_carpeta() {
        let folder = std::env::temp_dir().join(format!("autoviral-recursos-{}", std::process::id()));
        let said = json!({ "id": "abc-123", "data": text(b"uno"), "from": 0 });
        assert_eq!(keep(&folder, "proyecto1", &said).unwrap()["has"], 3);
        // Hasta que no llega entero, no está.
        assert_eq!(give(&folder, "proyecto1", &said).unwrap()["gone"], true);
        keep(&folder, "proyecto1", &json!({ "id": "abc-123", "data": text(b"dos"), "from": 3, "last": true })).unwrap();
        assert_eq!(give(&folder, "proyecto1", &json!({ "id": "abc-123" })).unwrap()["data"], text(b"unodos"));
        assert_eq!(give(&folder, "proyecto2", &json!({ "id": "abc-123" })).unwrap()["gone"], true);
        assert!(keep(&folder, "proyecto1", &json!({ "id": "../../fuera", "data": "" })).is_err());
        assert!(keep(&folder, "proyecto1", &json!({ "id": "otro-456", "data": text(b"x"), "from": 9 })).is_err());
        let _ = std::fs::remove_dir_all(&folder);
    }
}
