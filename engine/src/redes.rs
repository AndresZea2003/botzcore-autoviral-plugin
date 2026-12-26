//! Las redes: por dónde se entra en cada una, qué sitios son suyos y cómo se sabe si hay una sesión abierta. Se sabe por el nombre de
//! las cookies que cada red deja al entrar, que no obliga a abrir ni a leer nada; de lo que guardan no se mira el valor.

use serde_json::Value;
use url::Url;

pub struct Net {
    pub name: &'static str,
    /// Donde trabaja un bot.
    pub home: &'static str,
    /// Donde entra la persona.
    pub door: &'static str,
    pub hosts: &'static [&'static str],
    /// Las que hay con la sesión abierta: todas.
    signs: &'static [&'static str],
}

pub const NETS: [Net; 6] = [
    Net { name: "TikTok", home: "https://www.tiktok.com/tiktokstudio", door: "https://www.tiktok.com/login", hosts: &["tiktok.com"], signs: &["sessionid"] },
    Net { name: "Instagram", home: "https://www.instagram.com/", door: "https://www.instagram.com/accounts/login/", hosts: &["instagram.com"], signs: &["sessionid", "ds_user_id"] },
    Net { name: "YouTube", home: "https://studio.youtube.com/", door: "https://studio.youtube.com/", hosts: &["youtube.com"], signs: &["SAPISID"] },
    Net { name: "Facebook", home: "https://www.facebook.com/", door: "https://www.facebook.com/login", hosts: &["facebook.com"], signs: &["c_user", "xs"] },
    Net { name: "Threads", home: "https://www.threads.com/", door: "https://www.threads.com/login", hosts: &["threads.com", "threads.net"], signs: &["sessionid"] },
    Net { name: "X", home: "https://x.com/home", door: "https://x.com/i/flow/login", hosts: &["x.com", "twitter.com"], signs: &["auth_token"] },
];

pub fn named(name: &str) -> Option<&'static Net> {
    NETS.iter().find(|net| net.name == name)
}

/// Si un sitio es ese, o cuelga de él.
fn under(host: &str, of: &str) -> bool {
    let host = host.trim_start_matches('.').trim_end_matches('.').to_ascii_lowercase();
    host == of || host.strip_suffix(of).is_some_and(|rest| rest.ends_with('.'))
}

impl Net {
    pub fn owns(&self, host: &str) -> bool {
        self.hosts.iter().any(|one| under(host, one))
    }

    /// Si hay una sesión abierta, por las cookies que hay.
    pub fn inside(&self, cookies: &[Value]) -> bool {
        self.signs.iter().all(|sign| cookies.iter().any(|one| one["name"] == *sign && one["value"].as_str().is_some_and(|value| !value.is_empty()) && self.owns(one["domain"].as_str().unwrap_or_default())))
    }

    /// Si esa dirección es de esta red y se puede ir a ella con un bot. Por qué no, si no.
    pub fn leads(&self, address: &str) -> Result<Url, String> {
        let url = Url::parse(address).map_err(|_| "Esa dirección no vale.".to_owned())?;
        if url.scheme() != "https" || !url.username().is_empty() || !url.host_str().is_some_and(|host| self.owns(host)) {
            return Err(format!("Eso no es de {}: en este encargo no sales de ahí.", self.name));
        }
        let host = url.host_str().unwrap_or_default().to_ascii_lowercase();
        let path = url.path().to_ascii_lowercase();
        // Los que solo sirven para llevar a otro sitio.
        if ["l.", "lm."].iter().any(|start| host.starts_with(start)) || path == "/redirect" || path.starts_with("/l.php") || path.starts_with("/link/v2") {
            return Err(format!("Ese enlace sale de {}, y en este encargo no sales de ahí.", self.name));
        }
        let parts: Vec<&str> = path.split('/').filter(|part| !part.is_empty()).collect();
        if parts.iter().any(|part| GRAVE_PATHS.contains(part)) || host.starts_with("ads.") || host.starts_with("adsmanager.") {
            return Err("Esa página es de la cuenta, de anuncios o de pagos: ahí solo entra tu persona.".into());
        }
        Ok(url)
    }

    /// Si esa página es la de entrar, o una en que la red pide algo a la persona antes de seguir.
    pub fn asks(&self, address: &str) -> bool {
        let Ok(url) = Url::parse(address) else { return false };
        let Some(host) = url.host_str() else { return false };
        if ["accounts.google.com", "accounts.youtube.com"].contains(&host) {
            return true;
        }
        let path = url.path().to_ascii_lowercase();
        self.owns(host) && ["/login", "/accounts/login", "/i/flow/login", "/signin", "/checkpoint", "/challenge", "/two_step_verification", "/accounts/suspended", "/account/access"].iter().any(|start| path.starts_with(start))
    }
}

const GRAVE_PATHS: [&str; 17] = ["logout", "logout.php", "log_out", "signout", "settings", "accounts", "account", "accountscenter", "billing", "payments", "coin", "wallet", "ads", "adsmanager", "ad_center", "delete", "deactivate"];

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn la_sesion_se_sabe_por_todas_sus_cookies_y_solo_las_de_su_sitio() {
        let ig = named("Instagram").unwrap();
        let one = |name: &str, domain: &str| json!({ "name": name, "value": "x", "domain": domain });
        assert!(ig.inside(&[one("sessionid", ".instagram.com"), one("ds_user_id", ".instagram.com")]));
        assert!(!ig.inside(&[one("sessionid", ".instagram.com")]));
        assert!(!ig.inside(&[one("sessionid", ".tiktok.com"), one("ds_user_id", ".noinstagram.com")]));
        assert!(!ig.inside(&[json!({ "name": "sessionid", "value": "", "domain": ".instagram.com" }), one("ds_user_id", ".instagram.com")]));
    }

    #[test]
    fn un_bot_no_sale_de_la_red_ni_entra_en_la_cuenta() {
        let ig = named("Instagram").unwrap();
        for good in ["https://www.instagram.com/", "https://www.instagram.com/direct/inbox/", "https://www.instagram.com/p/abc/"] {
            assert!(ig.leads(good).is_ok(), "{good}");
        }
        for bad in ["https://evil.example/instagram.com", "https://instagram.com.evil.example/", "https://noinstagram.com/", "https://l.instagram.com/?u=https://evil.example", "http://www.instagram.com/", "https://www.instagram.com/accounts/logout/", "https://www.instagram.com/accounts/edit/", "https://a:b@www.instagram.com/", "javascript:alert(1)"] {
            assert!(ig.leads(bad).is_err(), "{bad}");
        }
        assert!(named("YouTube").unwrap().leads("https://www.youtube.com/redirect?q=https://evil.example").is_err());
        assert!(named("Facebook").unwrap().leads("https://business.facebook.com/latest/inbox/").is_ok());
        assert!(named("X").unwrap().leads("https://notx.com/").is_err());
    }

    #[test]
    fn se_reconoce_la_pagina_de_entrar() {
        assert!(named("YouTube").unwrap().asks("https://accounts.google.com/v3/signin/identifier"));
        assert!(named("Instagram").unwrap().asks("https://www.instagram.com/accounts/login/?next=/"));
        assert!(named("Instagram").unwrap().asks("https://www.instagram.com/challenge/abc"));
        assert!(!named("Instagram").unwrap().asks("https://www.instagram.com/direct/inbox/"));
        assert!(named("X").unwrap().asks("https://x.com/i/flow/login"));
    }
}
