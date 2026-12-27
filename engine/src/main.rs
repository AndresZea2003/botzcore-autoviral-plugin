//! El programa de Autoviral, que el motor de botzcore arranca en la máquina que guarda los datos. La página le dice qué hacer, por el
//! motor: una línea de JSON por cosa (`{id, said}`), contestada con otra del mismo número. Nada más entra ni sale de él.
//!
//!   look                          qué navegador hay aquí, y si se puede abrir una ventana
//!   enter {profile, net}          abre una ventana normal del navegador en la página de entrar, para la persona. Aquí no se ve lo que escribe
//!   entering {profile}            si esa ventana sigue abierta
//!   entered {profile}             la cierra
//!   door {profile, net}           lo mismo en el navegador sin ventana, para quien está lejos: se ve y se maneja con frame e input
//!   nets {profile}                en qué redes hay sesión, sin abrir ninguna página
//!   check {profile, net}          abre la portada de esa red y dice si se sigue dentro
//!   leave {profile, net}          quita de este equipo la sesión de esa red
//!   forget {profile}              borra el navegador entero de ese proyecto
//!   frame, input, hold            ver el navegador en directo, y manejarlo
//!   file {errand, data, first}    un trozo del video o la imagen que se va a publicar
//!   begin {profile, net, way, errand}   empieza un encargo de un bot
//!   step {profile, errand, steps}       lo que el bot pide hacer; se para en lo que haya que preguntar
//!   yes, no {profile, errand}           lo que la persona contestó
//!   end {profile, errand}
//!   sight {net, link, list?}          la miniatura, la foto, el banner y los videos de una página pública, en un navegador aparte y sin sesión
//!   keep, give, drop {profile, id}    los archivos de la carpeta de recursos (shelf.rs)
//!
//! Lo que no se pudo se contesta como `{wrong: "…"}`, en palabras para la persona.

mod browser;
mod cdp;
mod errand;
mod guard;
mod manos;
mod redes;
mod shelf;

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use serde::Deserialize;
use serde_json::{Value, json};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::sync::{Mutex, mpsc};

use browser::{Browser, Window};
use errand::Errand;
use guard::Guard;

/// Cuántos navegadores abiertos a la vez: uno por proyecto que se esté usando. Al llegar al tope se cierra el que más lleva sin usarse.
const MOST: usize = 4;

pub struct App {
    folder: PathBuf,
    guard: Arc<Guard>,
    open: Mutex<HashMap<String, Arc<Browser>>>,
    /// Las ventanas en que la persona está entrando.
    windows: Mutex<HashMap<String, Window>>,
    /// El encargo que hay en cada navegador, y su turno: dos cosas a la vez en la misma página se pisarían.
    errands: std::sync::Mutex<HashMap<String, Arc<Mutex<Option<Errand>>>>>,
    /// El turno del navegador de mirar páginas públicas: uno solo, que se cierra y se borra al acabar.
    sight: Mutex<()>,
}

impl App {
    async fn there(&self, profile: &str) -> Option<Arc<Browser>> {
        let mut open = self.open.lock().await;
        open.retain(|_, browser| !browser.gone());
        open.get(profile).cloned()
    }

    /// El navegador de un proyecto: el que ya está abierto, o uno que se abre ahora.
    async fn opened(&self, profile: &str) -> Result<Arc<Browser>, String> {
        {
            let mut windows = self.windows.lock().await;
            if windows.get_mut(profile).is_some_and(Window::open) {
                return Err("Todavía está abierta la ventana para entrar. Termina ahí, o ciérrala.".into());
            }
            windows.remove(profile);
        }
        let mut open = self.open.lock().await;
        open.retain(|_, browser| !browser.gone());
        if let Some(browser) = open.get(profile) {
            return Ok(browser.clone());
        }
        if open.len() >= MOST {
            let idle = open.iter().filter_map(|(name, browser)| Some((browser.unused()?, name.clone()))).max();
            if let Some((_, name)) = idle
                && let Some(browser) = open.remove(&name)
            {
                browser.close().await;
            }
        }
        if open.len() >= MOST {
            return Err("Hay demasiados navegadores abiertos en este equipo. Se cierran solos al rato de no usarse.".into());
        }
        let browser = Browser::launch(browser::home(&self.folder, profile), self.guard.clone()).await?;
        open.insert(profile.to_owned(), browser.clone());
        Ok(browser)
    }

    fn lane(&self, profile: &str) -> Arc<Mutex<Option<Errand>>> {
        self.errands.lock().unwrap_or_else(std::sync::PoisonError::into_inner).entry(profile.to_owned()).or_default().clone()
    }

    /// Falla si un bot está trabajando ahí.
    fn free(&self, now: &Option<Errand>) -> Result<(), String> {
        if now.as_ref().is_some_and(Errand::live) { Err("Un bot está trabajando en tus redes. Espera a que acabe, o páralo.".into()) } else { Ok(()) }
    }

    async fn does(&self, said: &Value) -> Result<Value, String> {
        let does = said["does"].as_str().unwrap_or_default();
        if does == "look" {
            return Ok(json!({ "speaks": 1, "browser": browser::found().map(|found| found.name), "window": browser::windowed() }));
        }
        if does == "file" {
            return errand::put(&self.folder, said);
        }
        let profile = said["profile"].as_str().filter(|name| browser::is_profile(name)).ok_or("Falta de qué proyecto es el navegador.")?;
        let net = || said["net"].as_str().and_then(redes::named).ok_or("Esa red no se conoce.".to_owned());
        let errand = said["errand"].as_str().unwrap_or_default();
        match does {
            "sight" => {
                let to = net()?.leads(said["link"].as_str().unwrap_or_default())?;
                self.sight(to.as_str(), said["list"] == true).await
            }
            "keep" => shelf::keep(&self.folder, profile, said),
            "give" => shelf::give(&self.folder, profile, said),
            "drop" => shelf::lose(&self.folder, profile, said),
            "enter" => {
                let net = net()?;
                let lane = self.lane(profile);
                let now = lane.lock().await;
                self.free(&now)?;
                if !browser::windowed() {
                    return Err("En este equipo no se pueden abrir ventanas.".into());
                }
                // La carpeta es de uno en uno: se cierra el de sin ventana.
                if let Some(browser) = self.open.lock().await.remove(profile) {
                    browser.close().await;
                }
                let mut windows = self.windows.lock().await;
                if let Some(mut before) = windows.remove(profile) {
                    before.close().await;
                }
                windows.insert(profile.to_owned(), Window::launch(&browser::home(&self.folder, profile), net).await?);
                Ok(json!({ "open": true }))
            }
            "entering" => Ok(json!({ "open": self.windows.lock().await.get_mut(profile).is_some_and(Window::open) })),
            "entered" => {
                if let Some(mut window) = self.windows.lock().await.remove(profile) {
                    window.close().await;
                }
                Ok(json!({ "open": false }))
            }
            "door" => {
                let net = net()?;
                let lane = self.lane(profile);
                let now = lane.lock().await;
                self.free(&now)?;
                let browser = self.opened(profile).await?;
                browser.goto(net.door).await?;
                Ok(browser.said())
            }
            "nets" => {
                let cookies = self.opened(profile).await?.cookies().await?;
                Ok(json!({ "in": redes::NETS.iter().filter(|net| net.inside(&cookies)).map(|net| net.name).collect::<Vec<_>>() }))
            }
            "check" => {
                let net = net()?;
                let lane = self.lane(profile);
                let now = lane.lock().await;
                self.free(&now)?;
                Ok(json!({ "in": errand::inside(&*self.opened(profile).await?, net).await? }))
            }
            "leave" => {
                let net = net()?;
                let lane = self.lane(profile);
                let now = lane.lock().await;
                self.free(&now)?;
                self.opened(profile).await?.leave(net).await?;
                Ok(json!({ "in": false }))
            }
            "forget" => {
                let lane = self.lane(profile);
                *lane.lock().await = None;
                if let Some(mut window) = self.windows.lock().await.remove(profile) {
                    window.close().await;
                }
                if let Some(browser) = self.open.lock().await.remove(profile) {
                    browser.close().await;
                }
                let home = browser::home(&self.folder, profile);
                for _ in 0..24 {
                    if !home.exists() || std::fs::remove_dir_all(&home).is_ok() {
                        return Ok(json!({ "closed": true }));
                    }
                    tokio::time::sleep(Duration::from_millis(250)).await;
                }
                Err("No se pudieron borrar las sesiones de este equipo. Inténtalo otra vez.".into())
            }
            "begin" => {
                let net = net()?;
                let way = said["way"].as_str().and_then(manos::Way::named).ok_or("Falta qué puede hacer el bot en esa red.")?;
                if errand.is_empty() {
                    return Err("Falta de qué encargo se habla.".into());
                }
                let lane = self.lane(profile);
                let mut now = lane.lock().await;
                self.free(&now)?;
                let browser = self.opened(profile).await?;
                if browser.held() {
                    return Err("Tienes el control del navegador. Devuélvelo para que el bot pueda empezar.".into());
                }
                if !errand::inside(&browser, net).await? {
                    return Ok(json!({ "out": true }));
                }
                let mut one = Errand::new(errand, net, way, &self.folder);
                let seen = one.look(&browser, None).await?;
                *now = Some(one);
                Ok(seen)
            }
            "step" | "yes" | "no" => {
                let lane = self.lane(profile);
                let mut now = lane.lock().await;
                let one = now.as_mut().filter(|one| one.id == errand).ok_or("Ese encargo ya no está en marcha.")?;
                let browser = self.there(profile).await.ok_or("El navegador de tus redes se cerró a medias.")?;
                match does {
                    "step" => one.step(&browser, said["steps"].as_array().map_or(&[], Vec::as_slice)).await,
                    "yes" => one.yes(&browser).await,
                    _ => one.no(&browser).await,
                }
            }
            "end" => {
                // Sin esperar turno: parar un encargo vale aunque esté a medias de un paso, que se acaba solo.
                let lane = self.lane(profile);
                let mut now = lane.lock().await;
                if now.as_ref().is_some_and(|one| one.id == errand) {
                    if let Some(one) = now.take() {
                        one.close();
                    }
                    if let Some(browser) = self.there(profile).await {
                        let _ = browser.goto("about:blank").await;
                    }
                }
                Ok(json!({ "ended": true }))
            }
            "frame" | "input" | "hold" => {
                let Some(browser) = self.there(profile).await else { return Ok(json!({ "closed": true })) };
                match does {
                    "frame" => return Ok(browser.frame(said["seen"].as_u64().unwrap_or(0)).await),
                    "input" => browser.input(said["events"].as_array().map_or(&[], Vec::as_slice)),
                    _ => browser.hold(said["on"] == true),
                }
                Ok(json!({}))
            }
            _ => Err("Eso no se le pide a este programa.".into()),
        }
    }

    /// Lo que una página pública enseña de sí. Nunca con las sesiones de la persona: es otro navegador, con su carpeta recién hecha.
    /// Lo que cualquiera ve en una página. `list`, si lo que se busca son los videos de un canal, que tardan más en salir que su foto.
    async fn sight(&self, to: &str, list: bool) -> Result<Value, String> {
        let _turn = self.sight.lock().await;
        let home = browser::home(&self.folder, "mirarpublico");
        let _ = std::fs::remove_dir_all(&home);
        let browser = Browser::launch(home.clone(), self.guard.clone()).await?;
        let seen = async {
            browser.goto(to).await?;
            let mut seen = Value::Null;
            for _ in 0..6 {
                browser.settle().await;
                seen = browser.evaluated(include_str!("sight.js")).await.unwrap_or_default();
                let found = if list { seen["videos"].as_array().is_some_and(|all| !all.is_empty()) } else { seen["image"].as_str().is_some_and(|image| image.starts_with("https://")) };
                if found {
                    break;
                }
            }
            Ok(seen)
        }
        .await;
        browser.close().await;
        let _ = std::fs::remove_dir_all(&home);
        seen
    }

    async fn answered(&self, said: &Value) -> Value {
        self.does(said).await.unwrap_or_else(|wrong| json!({ "wrong": wrong }))
    }

    async fn shut(&self) {
        for (_, mut window) in self.windows.lock().await.drain() {
            window.close().await;
        }
        let open: Vec<_> = self.open.lock().await.drain().map(|(_, browser)| browser).collect();
        for browser in open {
            browser.close().await;
        }
    }
}

/// Ata a este programa todo lo que arranque: si muere de golpe, sus navegadores mueren con él, y no quedan sueltos.
#[cfg(windows)]
fn bound() {
    use windows_sys::Win32::System::JobObjects::{AssignProcessToJobObject, CreateJobObjectW, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE, JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JobObjectExtendedLimitInformation, SetInformationJobObject};
    use windows_sys::Win32::System::Threading::GetCurrentProcess;
    // SAFETY: llamadas del sistema con lo que piden: un trabajo sin nombre, y sus límites en una estructura de su tamaño.
    unsafe {
        let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if job.is_null() {
            return;
        }
        let mut limits: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
        limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        SetInformationJobObject(job, JobObjectExtendedLimitInformation, (&raw const limits).cast(), size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32);
        // El trabajo se deja abierto a propósito: se cierra con este programa, y con él lo que haya dentro.
        AssignProcessToJobObject(job, GetCurrentProcess());
    }
}

#[cfg(not(windows))]
fn bound() {}

#[derive(Deserialize)]
struct Told {
    id: u64,
    #[serde(default)]
    said: Value,
}

fn main() {
    let Ok(runtime) = tokio::runtime::Builder::new_multi_thread().worker_threads(2).enable_all().build() else { return };
    runtime.block_on(run());
}

async fn run() {
    bound();
    let folder = std::env::var_os("BOTZCORE_PLUGIN_FOLDER").map_or_else(|| PathBuf::from("."), PathBuf::from);
    // Lo que quedara a medio subir de otra vez.
    let _ = std::fs::remove_dir_all(errand::shelf(&folder));
    let app = Arc::new(App { folder, guard: Arc::default(), open: Mutex::default(), windows: Mutex::default(), errands: Default::default(), sight: Mutex::default() });
    let (out, mut written) = mpsc::unbounded_channel::<String>();
    let writing = tokio::spawn(async move {
        let mut stdout = tokio::io::stdout();
        while let Some(mut line) = written.recv().await {
            line.push('\n');
            if stdout.write_all(line.as_bytes()).await.is_err() || stdout.flush().await.is_err() {
                break;
            }
        }
    });
    let mut lines = BufReader::new(tokio::io::stdin()).lines();
    while let Ok(Some(line)) = lines.next_line().await {
        let Ok(Told { id, said }) = serde_json::from_str::<Told>(&line) else { continue };
        let answer = move |answered: Value| json!({ "id": id, "said": answered }).to_string();
        // Lo que la persona hace con el ratón y las teclas, y los trozos de un archivo, en el orden en que llegan; lo demás, cada cosa a su paso.
        if matches!(said["does"].as_str(), Some("input" | "file" | "keep")) {
            let _ = out.send(answer(app.answered(&said).await));
            continue;
        }
        let (app, out) = (app.clone(), out.clone());
        tokio::spawn(async move {
            let _ = out.send(answer(app.answered(&said).await));
        });
    }
    // El motor soltó la línea: se acabó.
    app.shut().await;
    drop(out);
    let _ = tokio::time::timeout(Duration::from_secs(2), writing).await;
}
