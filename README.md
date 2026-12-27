# botzcore-autoviral-plugin

Autoviral: el estudio de quien crea contenido, dentro de botzcore. Ideas, guiones, portadas, calendario, comentarios y resultados de un
canal, con los bots de la persona en el equipo. Es un plugin de botzcore como cualquier otro: se añade por su enlace, se enciende, y
tiene su página en `/plugin/autoviral`.

Se añade en botzcore, en Ajustes, Plugins, con este enlace:

    https://github.com/AndresZea2003/botzcore-autoviral-plugin/releases/latest/download

Para tenerla con su icono y en su propia ventana: Configuración, Aplicación. En el teléfono, Canal, Aplicación.

Ahí mismo está «Buscar actualización», que pone la última versión sin reinstalar.

## Cambiarle el nombre

El nombre que se lee está solo en `plugin.json` (`name`): la app lo lee del kit (`src/shell/given.svelte.ts`). El `id` es otra cosa:
da la dirección y es por lo que botzcore guarda los datos, así que cambiarlo después de publicar es empezar de cero.

## Qué es de verdad

- **Los bots y sus chats.** Son los de la persona en botzcore. Cada bot del equipo tiene una conversación suya llamada «Autoviral»; su
  nombre, su aspecto y sus reglas se cambian en botzcore al cambiarlos aquí. Sacarlo del equipo no lo borra.
- **Los grupos.** Varios bots en un chat («Autoviral: <nombre>» en botzcore). Contestan por turnos, y con @ solo a quien se nombra.
- **Los proyectos.** Cada uno es un entorno de botzcore, con su canal, sus piezas y sus bots. Se cambia y se crea en el lateral o, en el teléfono, arriba a la izquierda. Antes de pasar a otro se guarda todo, y si allí no está puesto Autoviral, se pregunta.
- **Las notas de voz.** Con el campo vacío, el botón de enviar es un micrófono: se mantiene para grabar, a la izquierda cancela y hacia arriba bloquea. El bot la oye y deja escrito lo que dice.
- **Las llamadas.** Se habla con un bot o un grupo y se le oye con la voz del dispositivo. Lo dicho va por el mismo camino que un mensaje
  escrito y queda en el chat. Entender lo que se dice lo hace el navegador: donde no sabe, en la llamada se escribe.
- **La pantalla de un bot.** Se ve junto a su chat, se toma y se devuelve, si el equipo que lo mueve tiene pantalla que darle.
  Es la suya de botzcore, en la máquina en que contesta. Hasta que la persona no se la activa no la tiene: el bot la pide en el chat y
  Autoviral enseña qué supone y un botón. Nunca se activa sola, tampoco en una automatización.
- **Lo que proponen.** Con cada mensaje va cómo está el canal, y el bot puede acabar el suyo con un bloque que Autoviral entiende
  (`src/desk/pact.ts`): un guion, textos por red, portadas, ideas, fechas, tareas, un plan. Se propone o se hace según sus permisos.
- **Tus redes.** La persona entra una vez en cada red (TikTok, Instagram, YouTube, Facebook, Threads, X) y esa sesión vale para todos los bots
  del proyecto. Entra ella, en la página de la red: Autoviral no ve ni guarda contraseñas. Por cada red se elige si un bot solo mira, prepara
  y pregunta, o lo hace solo; lo hace cumplir el programa (`engine/`), no el bot.
- **Las cifras.** Un bot apunta lo que lee en las redes, también de lo que se publicó por fuera, con `{"hace":"cifras"}` (`src/desk/figures.ts`):
  vistas, me gusta, comentarios, compartidos, guardados, seguidores y cuánto se ve. Lo que no leyó queda sin saberse, no en cero.
- **Lo que se ve es lo publicado.** Cada publicación con enlace lleva su miniatura de verdad, y el canal, su foto, su banner y su nombre
  (`src/desk/portraits.ts`). YouTube y TikTok los dan a cualquiera; lo demás lo mira el programa (`sight`) en un navegador aparte, sin la sesión
  de nadie. Lo que no se halla sigue con su afiche.
- **Con escritorio propio, 5 minutos.** Es lo que botzcore da a cada tarea programada de un bot con escritorio, y allí no le llegan sus memorias:
  el límite y el formato de las cifras van en su regla (`onDesktop`, en `src/desk/plans.ts`).
- **Los encargos.** Un bot revisa comentarios, trae cifras, publica o contesta dentro de una red, uno cada vez. Se ve en directo, se le toma el
  control y se para. Si no se sabe si algo salió, se dice y no se repite.
- **Los recursos.** Una carpeta con referencias y con lo que hacen los bots, de todos o de uno. El bot ve la lista y pide lo que quiere mirar.
- **Las ideas con imagen.** Si se piden así, cada idea trae su portada. Si el bot sabe generar imágenes (los de Codex), es una imagen suya; si no,
  la compone Autoviral.
- **Los datos.** Se guardan con `kit.kept`, en la máquina que tiene los de botzcore, y se ven desde cualquier aparato de la persona.

## Qué no hace todavía, y lo dice

- **Las redes no se probaron con cuentas de verdad.** Solo con páginas simuladas. Las de verdad cambian y pueden pedir comprobaciones, limitar una
  cuenta que se mueve sola o no dejar entrar (Google, sobre todo, si no es desde la ventana de esa máquina).
- **Los encargos solo avanzan con Autoviral abierta,** y no se programan solos: a la hora de publicar, Autoviral avisa y se lo encargas a un bot.
- **No genera imágenes ni videos por su cuenta.** Eso depende de las herramientas de cada bot.
- **Lo que un bot hace a una hora lo lleva la agenda de botzcore:** se ve y se cambia en los dos sitios, y se hace con Autoviral cerrada si el equipo que guarda tus datos está encendido. Si botzcore no acepta las de un bot, las lleva Autoviral mientras está abierta, y pasan solas a botzcore cuando las acepte. Sin escritorio propio, el bot solo escribe y propone: no entra en las redes ni publica.
- **A qué se dedica un bot es su descripción en botzcore:** se lee y se cambia en los dos sitios. Con descripción, los demás bots de botzcore pueden consultarle.
- **Las automatizaciones por algo que pasa,** como una pieza que queda lista, solo funcionan con Autoviral abierta.

## Cómo está hecho

- `src/ui.ts` monta la página en una raíz en sombra, con sus estilos dentro.
- `src/shell` es lo que la une a botzcore: `heart` (bots y chats, con `/client.js`), `kept` (guardar, partido en trozos de 16.000
  letras y en dos juegos, para que un corte no deje sin nada), `merge` (juntar cambios de dos sitios), `route` (la dirección).
- `engine/` es su programa, en Rust: botzcore lo tiene en marcha en la máquina que guarda los datos. Abre un Chrome o Edge aparte para cada
  proyecto (`browser`, `cdp`), decide qué es de cada red (`redes`) y qué puede tocar un bot (`manos`), y guarda los archivos (`shelf`). La página
  le habla con `src/shell/motor.svelte.ts`. Viene del de Vendebot Plus: un inicio de sesión por red para todos los bots, en vez de uno por bot en
  su escritorio, y mucho más rápido.
- `src/desk` son los datos y lo que se puede hacer con ellos; `src/pages` y `src/ui`, lo que se ve.

## Trabajar en ella

```
bun install
bun run dev     # http://localhost:47233, el enlace que se añade en botzcore
bun run check   # tipos, pruebas, compilación y plugin.json
bun run pack    # lo que se publica, en dist/: plugin.json, ui.js, icon.svg y el programa de este equipo
cargo test --manifest-path engine/Cargo.toml
```

La primera vez compila el programa, y hace falta Rust. Con `AUTOVIRAL_ENGINES=<carpeta>` usa uno ya compilado.

`.github/workflows/release.yml` compila el programa para Linux, Mac y Windows y publica al subir una etiqueta `v…`, que ha de ser la versión de `plugin.json`.
