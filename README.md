# Trazo3D · Generador de STL

Aplicación web estática para crear modelos 3D imprimibles a partir de texto.
Escribes un texto, eliges una tipografía y un tipo de objeto, ves una previsualización 3D en vivo y descargas el archivo STL.

Todo se calcula en el navegador. No hay servidor de cálculo, ni base de datos, ni dependencias de CDN: la aplicación funciona sin conexión una vez cargada.

## Características

- Texto libre (hasta 48 caracteres, varias líneas, tildes y eñes).
- 10 tipografías incluidas (Anton, Bebas Neue, Oswald, Montserrat, Playfair, Cinzel, Lobster, Pacifico, Great Vibes, Press Start 2P).
- Objeto actual: **sello de estampado** (base rectangular redondeada o circular, texto en relieve, marco opcional, texto espejado para estampar).
- Ajustes: tamaño, espaciado, interlineado, grosor de base, altura de relieve, margen, radio de esquinas, marco.
- Previsualización 3D con rotación, zoom, vista superior, aristas y rejilla.
- Descarga en STL binario en milímetros, eje Z hacia arriba.
- Los ajustes se guardan en `localStorage`.

## Puesta en marcha

Los módulos ES y las fuentes necesitan servirse por HTTP; abrir `index.html` directamente con `file://` no funciona.

Opción 1, con el script incluido:

```bash
./start.sh            # empieza en el 8000 y usa el primero libre
./start.sh 9000       # puerto concreto (falla si está ocupado)
```

El script indica en la consola la dirección exacta (por ejemplo, <http://localhost:8002>).

Opción 2, con Python directamente:

```bash
python3 -m http.server 8000
```

Requisitos: un navegador moderno con WebGL (Chrome, Edge, Firefox o Safari actualizados) y Python 3 para el servidor local. No hace falta Node.js ni npm.

## Estructura

```
index.html              Maquetación, importmap y diálogo de ayuda
css/styles.css          Estilos (tema oscuro, responsive)
js/main.js              Estado, eventos, generación y descarga
js/config/
  fonts.js              Catálogo de tipografías
  textControls.js       Ajustes comunes de texto (tamaño, espaciado, interlineado)
js/models/
  index.js              Registro de modelos y modelos previstos
  stamp.js              Generador del sello de estampado
js/core/
  fontLoader.js         Carga de fuentes con opentype.js (con caché)
  textShapes.js         Texto → THREE.Shape (kerning, líneas, agujeros)
  geometry.js           Formas base, extrusión, volumen y estadísticas
  stl.js                Exportador STL binario y nombres de archivo
  errors.js             Errores previstos para el usuario
js/ui/
  viewer.js             Escena three.js, cámara, luces y contornos
  controls.js           Controles generados a partir de un esquema
  icons.js, toast.js    Iconos y avisos
vendor/                 three.js r170, OrbitControls, RoomEnvironment, opentype.js 1.3.4
assets/fonts/           Tipografías TTF y sus licencias
```

## Añadir un nuevo tipo de objeto

Cada modelo es un objeto que cumple este contrato (ver `js/models/index.js`):

```js
export const keychainModel = {
  id: 'keychain',
  name: 'Llavero',
  shortName: 'Llavero',
  description: 'Placa con texto y anilla de sujeción.',
  icon: 'keychain',          // nombre de un icono en js/ui/icons.js
  filePrefix: 'llavero',     // prefijo del archivo descargado
  controls: [                // esquema de ajustes específicos
    { key: 'thickness', label: 'Grosor', type: 'range', min: 2, max: 6, step: 0.5, default: 3, unit: 'mm' },
    { key: 'mirror', label: 'Espejar', type: 'toggle', default: false },
  ],
  build({ font, text, textSize, letterSpacing, lineHeight, settings }) {
    // Devuelve { group: THREE.Group, stats, meta? }
    // - group: malla(s) en espacio Z-arriba, con la base en z = 0
    // - stats: se calculan con computeGroupStats(group)
  },
  badge(settings) { return null; }, // texto opcional bajo la vista
};
```

Pasos:

1. Crea `js/models/keychain.js` con el objeto anterior. Usa `createTextShapes` para el texto y las utilidades de `js/core/geometry.js` para las formas.
2. Regístralo en `MODELS` de `js/models/index.js` y quita su entrada de `UPCOMING_MODELS`.
3. Si necesitas un icono nuevo, añádelo en `js/ui/icons.js`.

Los ajustes se normalizan y persisten automáticamente según el esquema, así que no hace falta código adicional de interfaz.

## Consejos de impresión

- Capa de 0,16–0,20 mm y 3–4 perímetros.
- Imprime con el relieve hacia arriba; no necesita soportes.
- Para estampar en arcilla, cuero o fondant, deja activado el texto espejado.
- Tamaños pequeños de letra (menos de 6 mm) pueden perder detalle; usa tipografías gruesas como Anton o Bebas Neue.
- El STL contiene varias piezas cerradas (base, texto y marco) que se tocan o solapan ligeramente. Comprueba la vista previa del laminador antes de imprimir.

## Limitaciones conocidas

- Los emojis y los caracteres combinados (por ejemplo, acentos escritos con combinación de dos códigos) no están garantizados; usa caracteres precompuestos.
- El texto muy fino o muy pequeño puede generar detalles por debajo del tamaño mínimo de boquilla.
- El peso y el volumen son estimaciones con PLA a 1,24 g/cm³.

## Licencias

El código propio de la aplicación no incluye todavía un archivo de licencia. Las bibliotecas y tipografías de terceros mantienen sus licencias originales; consulta [THIRD_PARTY.md](THIRD_PARTY.md).
