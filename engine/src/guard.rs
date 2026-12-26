//! A dónde se deja ir al navegador: a la web, y a nada de esta máquina ni de su red. Quien lo maneja lo hace desde una
//! página, y sin esto llegaría con él a lo que solo se ve desde dentro: el motor, el router, otros equipos.

use std::collections::HashMap;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use url::{Host, Url};

/// Cuánto vale lo que se averiguó de un nombre.
const FRESH: Duration = Duration::from_secs(300);

const INSIDE: &str = "Eso es de este equipo o de su red, y el navegador no entra ahí.";
const NOT_WEB: &str = "Solo se abren direcciones de la web.";

#[derive(Default)]
pub struct Guard {
    /// Qué nombres llevan a la web (`true`) y cuáles adentro, y cuándo se supo.
    known: Mutex<HashMap<String, (Instant, bool)>>,
}

fn inside_v4(ip: Ipv4Addr) -> bool {
    let [a, b, ..] = ip.octets();
    ip.is_loopback() || ip.is_private() || ip.is_link_local() || ip.is_unspecified() || ip.is_broadcast() || ip.is_multicast() || a == 0 || (a == 100 && (64..128).contains(&b))
}

fn inside_v6(ip: Ipv6Addr) -> bool {
    if let Some(mapped) = ip.to_ipv4_mapped() {
        return inside_v4(mapped);
    }
    let first = ip.segments()[0];
    ip.is_loopback() || ip.is_unspecified() || ip.is_multicast() || (first & 0xfe00) == 0xfc00 || (first & 0xffc0) == 0xfe80
}

fn inside(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(ip) => inside_v4(ip),
        IpAddr::V6(ip) => inside_v6(ip),
    }
}

impl Guard {
    /// Si se deja pedir esa dirección: nada, o por qué no, en palabras para la persona.
    pub async fn allows(&self, address: &str) -> Result<(), String> {
        let Ok(url) = Url::parse(address) else { return Err(NOT_WEB.into()) };
        match url.scheme() {
            "http" | "https" | "ws" | "wss" => {}
            // Lo que una página lleva consigo, y no se pide a nadie.
            "data" | "blob" | "about" => return Ok(()),
            _ => return Err(NOT_WEB.into()),
        }
        let name = match url.host() {
            Some(Host::Ipv4(ip)) => return if inside_v4(ip) { Err(INSIDE.into()) } else { Ok(()) },
            Some(Host::Ipv6(ip)) => return if inside_v6(ip) { Err(INSIDE.into()) } else { Ok(()) },
            Some(Host::Domain(name)) => name.trim_end_matches('.').to_ascii_lowercase(),
            None => return Err(NOT_WEB.into()),
        };
        if name == "localhost" || [".localhost", ".local", ".internal", ".lan", ".home", ".ts.net"].iter().any(|end| name.ends_with(end)) || !name.contains('.') {
            return Err(INSIDE.into());
        }
        let known = self.known.lock().unwrap_or_else(PoisonError::into_inner).get(&name).copied();
        let outside = match known {
            Some((at, outside)) if at.elapsed() < FRESH => outside,
            _ => {
                // Un nombre que no lleva a ningún sitio no lleva adentro: el navegador dirá que no existe.
                let outside = match tokio::time::timeout(Duration::from_secs(5), tokio::net::lookup_host((name.as_str(), 443))).await {
                    Ok(Ok(mut found)) => !found.any(|one| inside(one.ip())),
                    _ => true,
                };
                self.known.lock().unwrap_or_else(PoisonError::into_inner).insert(name, (Instant::now(), outside));
                outside
            }
        };
        if outside { Ok(()) } else { Err(INSIDE.into()) }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn nothing_of_this_machine_or_its_network_is_asked_for() {
        let guard = Guard::default();
        for inside in ["http://localhost:47100/", "http://127.0.0.1/", "http://[::1]/", "http://192.168.1.1/", "http://10.0.0.2/", "http://169.254.169.254/", "http://100.100.1.1/", "https://equipo.tail.ts.net/", "http://router/", "http://[::ffff:127.0.0.1]/", "http://0.0.0.0/", "ws://127.0.0.1:9222/"] {
            assert!(guard.allows(inside).await.is_err(), "{inside}");
        }
        for not_web in ["file:///c:/windows/win.ini", "chrome://version"] {
            assert!(guard.allows(not_web).await.is_err(), "{not_web}");
        }
        assert!(guard.allows("https://8.8.8.8/").await.is_ok());
        assert!(guard.allows("data:text/plain,hola").await.is_ok());
    }
}
