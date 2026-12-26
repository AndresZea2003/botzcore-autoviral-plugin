//! El encargo de un bot en una red: por dónde va, lo que ya escribió y lo que espera el visto bueno. El bot dice pasos; aquí se mira cada
//! uno (manos.rs), se hace, y se contesta con lo que se ve después. Al llegar a algo que la persona ha de decidir, se para ahí.

use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use serde_json::{Value, json};

use crate::browser::Browser;
use crate::manos::{self, Before, Thing, Verdict, Way};
use crate::redes::Net;

/// Cuánto sin saber nada de quien lo lleva hasta que se da por acabado: la página se cerró a medias.
const ALIVE: Duration = Duration::from_secs(15 * 60);
/// Lo más que pesa lo que se sube.
const LARGEST: u64 = 600 * 1024 * 1024;

/// Lo que se iba a hacer cuando hubo que preguntar.
#[derive(Clone)]
enum Act {
    Click(u64),
    Key(String),
}

struct Pending {
    act: Act,
    label: String,
    url: String,
    drafts: Vec<String>,
}

pub struct Errand {
    pub id: String,
    net: &'static Net,
    way: Way,
    folder: PathBuf,
    /// Si hay algo escrito o adjunto que podría salir.
    drafted: bool,
    /// Cuántas cosas han salido.
    sent: u32,
    /// Algo se mandó y no se supo si salió: en este encargo ya no se manda nada más.
    unsure: bool,
    pending: Option<Pending>,
    at: Instant,
}

/// Donde espera lo que se va a subir.
pub fn shelf(folder: &Path) -> PathBuf {
    folder.join("subir")
}

fn is_id(name: &str) -> bool {
    (6..=64).contains(&name.len()) && name.bytes().all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
}

/// La carpeta de un encargo, con lo que va a subir dentro.
fn spot(folder: &Path, errand: &str) -> PathBuf {
    shelf(folder).join(errand)
}

/// Un nombre de archivo sin nada que no deba llevar.
fn clean(name: &str) -> String {
    let (stem, end) = name.rsplit_once('.').unwrap_or((name, ""));
    let keep = |text: &str, most: usize| text.chars().filter(|letter| letter.is_alphanumeric() || matches!(letter, ' ' | '-' | '_')).take(most).collect::<String>().trim().to_owned();
    let (stem, end) = (keep(stem, 60), keep(end, 5).to_lowercase());
    format!("{}{}{end}", if stem.is_empty() { "archivo" } else { &stem }, if end.is_empty() { "" } else { "." })
}

/// Guarda un trozo de lo que se va a subir.
pub fn put(folder: &Path, said: &Value) -> Result<Value, String> {
    use std::io::Write;
    let errand = said["errand"].as_str().filter(|id| is_id(id)).ok_or("Falta de qué encargo es ese archivo.")?;
    let at = spot(folder, errand);
    if said["first"] == true {
        let _ = std::fs::remove_dir_all(&at);
        std::fs::create_dir_all(&at).map_err(|_| "No se pudo guardar el archivo en este equipo.")?;
    }
    let file = at.join(clean(said["name"].as_str().unwrap_or_default()));
    let bytes = crate::shelf::bytes(said["data"].as_str().unwrap_or_default());
    let had = std::fs::metadata(&file).map_or(0, |one| one.len());
    if had != said["from"].as_u64().unwrap_or(0) {
        return Err("Ese archivo no llegó entero. Vuelve a adjuntarlo.".into());
    }
    if had + bytes.len() as u64 > LARGEST {
        return Err("Pesa demasiado: caben hasta 600 MB.".into());
    }
    std::fs::OpenOptions::new().create(true).append(true).open(&file).and_then(|mut to| to.write_all(&bytes)).map_err(|_| "No se pudo guardar el archivo en este equipo.")?;
    Ok(json!({ "has": had + bytes.len() as u64 }))
}

/// Abre la portada de una red y dice si se sigue dentro.
pub async fn inside(browser: &Browser, net: &Net) -> Result<bool, String> {
    if !net.inside(&browser.cookies().await?) {
        return Ok(false);
    }
    browser.goto(net.home).await?;
    browser.settle().await;
    // Algunas dejan ver la portada un momento antes de pedir la contraseña.
    tokio::time::sleep(Duration::from_millis(700)).await;
    Ok(!net.asks(&browser.at()) && net.inside(&browser.cookies().await?))
}

fn drafts(view: &Value) -> Vec<String> {
    view["drafts"].as_array().map(|all| all.iter().filter_map(|one| one.as_str().map(String::from)).collect()).unwrap_or_default()
}

impl Errand {
    pub fn new(id: &str, net: &'static Net, way: Way, folder: &Path) -> Self {
        Self { id: id.to_owned(), net, way, folder: folder.to_owned(), drafted: false, sent: 0, unsure: false, pending: None, at: Instant::now() }
    }

    pub fn live(&self) -> bool {
        self.at.elapsed() < ALIVE
    }

    /// Lo que subió ya no hace falta aquí.
    pub fn close(&self) {
        if is_id(&self.id) {
            let _ = std::fs::remove_dir_all(spot(&self.folder, &self.id));
        }
    }

    fn file(&self) -> Option<PathBuf> {
        is_id(&self.id).then(|| std::fs::read_dir(spot(&self.folder, &self.id)).ok()?.flatten().next().map(|one| one.path())).flatten()
    }

    /// Cómo está todo ahora: lo que ve el bot, o que hay que volver a entrar.
    pub async fn look(&mut self, browser: &Browser, note: Option<String>) -> Result<Value, String> {
        self.at = Instant::now();
        browser.handled();
        let at = browser.at();
        if self.net.asks(&at) {
            return Ok(json!({ "out": true }));
        }
        let mut note = note;
        // Algo de la página llevó fuera de la red: se vuelve.
        if !url::Url::parse(&at).ok().and_then(|url| url.host_str().map(|host| self.net.owns(host))).unwrap_or(false) {
            browser.goto(self.net.home).await?;
            browser.settle().await;
            note = Some(format!("Eso llevaba fuera de {}, y en este encargo no se sale: estás otra vez en la portada.", self.net.name));
        }
        browser.alone().await;
        let view = browser.see().await?;
        Ok(json!({ "seen": manos::shown(&view), "url": view["url"], "title": view["title"], "note": note, "sent": self.sent }))
    }

    /// Hace lo que el bot pide, por orden, hasta algo que no se puede, que hay que preguntar, o que cambió la página.
    pub async fn step(&mut self, browser: &Browser, steps: &[Value]) -> Result<Value, String> {
        self.at = Instant::now();
        if self.pending.is_some() {
            return Err("Hay algo esperando el visto bueno de tu persona.".into());
        }
        if browser.held() {
            return Ok(json!({ "held": true }));
        }
        let mut note = None;
        for one in steps.iter().take(6) {
            match self.act(browser, one).await {
                Ok(None) => {}
                Ok(Some(stop)) => return Ok(stop),
                Err(wrong) => {
                    note = Some(wrong);
                    break;
                }
            }
        }
        self.look(browser, note).await
    }

    async fn thing(&self, browser: &Browser, n: u64) -> Result<Thing, String> {
        Ok(Thing::read(&browser.found(n, "say", "").await?))
    }

    async fn act(&mut self, browser: &Browser, one: &Value) -> Result<Option<Value>, String> {
        let does = one["paso"].as_str().unwrap_or_default().to_lowercase();
        let text = one["texto"].as_str().unwrap_or_default();
        let n = || one["n"].as_u64().or_else(|| one["n"].as_str().and_then(|n| n.trim_matches(['[', ']']).parse().ok())).filter(|n| *n > 0).ok_or("Falta el número de lo que quieres usar.".to_owned());
        match does.as_str() {
            "ver" => {}
            "abrir" => {
                let to = one["a"].as_str().unwrap_or_default();
                let to = if to.starts_with('/') && !to.starts_with("//") { url::Url::parse(self.net.home).and_then(|home| home.join(to)).map(String::from).unwrap_or_default() } else { to.to_owned() };
                let url = self.net.leads(&to)?;
                browser.goto(url.as_str()).await?;
                browser.settle().await;
            }
            "atras" | "atrás" => {
                browser.nav("back").await?;
                browser.settle().await;
            }
            "clic" => {
                let n = n()?;
                let thing = self.thing(browser, n).await?;
                if let Some(href) = &thing.href {
                    self.net.leads(href)?;
                }
                let verdict = manos::click(self.way, &thing, self.drafted);
                return self.decide(browser, verdict, Act::Click(n), &thing.label).await;
            }
            "escribir" => {
                let n = n()?;
                let thing = self.thing(browser, n).await?;
                if let Verdict::No(why) = manos::write(self.way, &thing) {
                    return Err(why.into());
                }
                let text: String = text.chars().take(5000).collect();
                browser.fill(n, &text).await?;
                self.drafted |= !thing.search && !text.trim().is_empty();
                tokio::time::sleep(Duration::from_millis(300)).await;
            }
            "elegir" => {
                let n = n()?;
                let thing = self.thing(browser, n).await?;
                match manos::click(self.way, &thing, true) {
                    Verdict::No(why) => return Err(why.into()),
                    _ => browser.choose(n, text).await?,
                }
                tokio::time::sleep(Duration::from_millis(300)).await;
            }
            "tecla" => {
                let on = browser.found(0, "say", "").await?;
                let on = (on["none"] != true).then(|| Thing::read(&on));
                if let Some(href) = on.as_ref().and_then(|thing| thing.href.as_ref())
                    && ["enter", "intro"].contains(&manos::plain(text).as_str())
                {
                    self.net.leads(href)?;
                }
                let verdict = manos::key(self.way, text, on.as_ref(), self.drafted);
                let label = on.map(|thing| if thing.kind == "campo" { format!("Intro en «{}»", thing.label) } else { thing.label }).unwrap_or_else(|| "Intro".into());
                return self.decide(browser, verdict, Act::Key(text.to_owned()), &label).await;
            }
            "adjuntar" => {
                if self.way == Way::Look {
                    return Err("En esta red solo miras.".into());
                }
                let file = self.file().ok_or("En este encargo no hay ningún archivo que subir. Si hace falta, acaba y díselo a tu persona.")?;
                if !browser.attach(&file).await? {
                    return Err("En esta página no hay dónde subir un archivo todavía. Abre antes la de subir.".into());
                }
                self.drafted = true;
                browser.settle().await;
                tokio::time::sleep(Duration::from_secs(2)).await;
            }
            "esperar" => tokio::time::sleep(Duration::from_secs(5)).await,
            _ => return Err("Ese paso no existe. Valen: ver, abrir, clic, escribir, elegir, tecla, atras, adjuntar, esperar y fin.".into()),
        }
        Ok(None)
    }

    /// Lo hace, lo deja a la espera, o no.
    async fn decide(&mut self, browser: &Browser, verdict: Verdict, act: Act, label: &str) -> Result<Option<Value>, String> {
        let sends = verdict == Verdict::Send;
        match verdict {
            Verdict::No(why) => return Err(why.into()),
            Verdict::Go => {
                self.perform(browser, &act).await?;
                browser.settle().await;
                return Ok(None);
            }
            Verdict::Send | Verdict::Ask if self.unsure => return Err("Lo de antes no se sabe si salió: en este encargo no se manda nada más. Acaba y cuéntaselo a tu persona.".into()),
            Verdict::Send if self.way == Way::Alone && self.sent == 0 => {
                let view = browser.see().await?;
                return self.launch(browser, &act, &view, true).await.map(Some);
            }
            Verdict::Send | Verdict::Ask => {}
        }
        // Lo que se le enseña a la persona es lo que hay ahora en la página, y es lo que tendrá que haber cuando diga que sí. Los números
        // son de esta misma mirada: `see` da los mismos mientras la página no cambie.
        let view = browser.see().await?;
        let now = self.label(browser, &act).await?;
        if now != label {
            return Err("La página cambió. Mírala otra vez.".into());
        }
        let shot = browser.shot().await.ok();
        let drafts = drafts(&view);
        let url = browser.at();
        self.pending = Some(Pending { act, label: label.to_owned(), url: url.clone(), drafts: drafts.clone() });
        Ok(Some(json!({ "ask": { "label": label, "sends": sends, "drafts": drafts, "url": url, "shot": shot, "file": self.drafted.then(|| self.file()).flatten().and_then(|file| file.file_name().map(|name| name.to_string_lossy().into_owned())) } })))
    }

    async fn label(&self, browser: &Browser, act: &Act) -> Result<String, String> {
        Ok(match act {
            Act::Click(n) => self.thing(browser, *n).await?.label,
            Act::Key(_) => {
                let on = browser.found(0, "say", "").await?;
                if on["none"] == true {
                    "Intro".into()
                } else {
                    let thing = Thing::read(&on);
                    if thing.kind == "campo" { format!("Intro en «{}»", thing.label) } else { thing.label }
                }
            }
        })
    }

    async fn perform(&self, browser: &Browser, act: &Act) -> Result<(), String> {
        match act {
            Act::Click(n) => browser.click(*n).await,
            Act::Key(key) => browser.press(key),
        }
    }

    /// Lo manda, y mira si salió. `sends`: si se sabe que con eso sale algo.
    async fn launch(&mut self, browser: &Browser, act: &Act, view: &Value, sends: bool) -> Result<Value, String> {
        let before = Before { url: view["url"].as_str().unwrap_or_default().to_owned(), text: view["text"].as_str().unwrap_or_default().to_owned(), drafts: drafts(view) };
        self.perform(browser, act).await?;
        browser.settle().await;
        let mut went = None;
        for _ in 0..10 {
            if let Ok(now) = browser.see().await {
                went = manos::went(&before, now["url"].as_str().unwrap_or_default(), now["text"].as_str().unwrap_or_default(), &drafts(&now));
                if went.is_some() {
                    break;
                }
                // Un botón sin nombre que no se llevó lo escrito no mandó nada.
                if !sends && (before.drafts.is_empty() || before.drafts.iter().all(|one| drafts(&now).contains(one))) {
                    return self.look(browser, None).await;
                }
            }
            tokio::time::sleep(Duration::from_millis(800)).await;
        }
        let said = match went {
            Some(true) => {
                self.sent += 1;
                self.drafted = false;
                "si"
            }
            Some(false) => {
                self.unsure = true;
                "no"
            }
            None => {
                self.unsure = true;
                "duda"
            }
        };
        let note = match said {
            "si" => "Salió: se ve en la página.",
            "no" => "La red dio un error al mandarlo. No lo repitas: acaba y cuéntalo.",
            _ => "No se sabe si salió. No lo repitas: acaba y cuéntalo.",
        };
        let shot = browser.shot().await.ok();
        let mut look = self.look(browser, Some(note.into())).await?;
        look["went"] = json!(said);
        look["shot"] = json!(shot);
        look["drafts"] = json!(before.drafts);
        Ok(look)
    }

    /// La persona dio el visto bueno: se hace justo lo que vio, si sigue igual.
    pub async fn yes(&mut self, browser: &Browser) -> Result<Value, String> {
        self.at = Instant::now();
        let pending = self.pending.take().ok_or("No hay nada esperando tu visto bueno.")?;
        let same = browser.at() == pending.url && self.label(browser, &pending.act).await.is_ok_and(|label| label == pending.label);
        let view = browser.see().await?;
        if !same || drafts(&view) != pending.drafts {
            return self.look(browser, Some("La página cambió desde que tu persona lo vio, así que no se hizo. Prepáralo otra vez.".into())).await.map(|mut look| {
                look["changed"] = json!(true);
                look
            });
        }
        let sends = match &pending.act {
            Act::Click(n) => manos::click(self.way, &self.thing(browser, *n).await?, true) == Verdict::Send,
            Act::Key(_) => true,
        };
        self.launch(browser, &pending.act, &view, sends).await
    }

    pub async fn no(&mut self, browser: &Browser) -> Result<Value, String> {
        self.pending = None;
        self.look(browser, Some("Tu persona dijo que no: eso no se hace. Si el encargo era solo eso, acaba.".into())).await
    }
}
