# Piano Repository

[Explorar el catálogo](https://stillthebest1973.github.io/piano-repository/) · [Consultar el JSON](https://stillthebest1973.github.io/piano-repository/catalog.json)

Busca por título, autor, ID o enlace de MuseScore y filtra por duración. La selección se guarda en el navegador. Expórtala en JSON para trasladarla a otro dispositivo. Importar una selección modifica solo tu lista local.

## Datos

35 804 fichas de piano solo derivadas de [PDMX, Long et al.](https://doi.org/10.5281/zenodo.15571083), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se filtraron registros válidos, deduplicados y sin conflicto de licencia según el conjunto. Se normalizaron campos y se ordenaron por visitas. Varias versiones pueden corresponder a la misma obra. La colección contiene metadatos y enlaces de origen. No incluye MIDI ni audio.

GET catalog.json devuelve un objeto de versión 1 con count e items. Cada ficha incluye id, title, author, seconds, notes, views y source. Los valores numéricos ausentes se representan con cero. Las visitas corresponden al momento de la recopilación.

## Desarrollo

Sirve esta carpeta con un servidor HTTP estático, por ejemplo con python -m http.server 8000 --bind 127.0.0.1 y abre http://127.0.0.1:8000/. Para regenerar la selección original, ejecuta python build.py RUTA con PDMX.csv y piano_solo.csv en esa carpeta. El segundo CSV contiene las columnas «ID de MuseScore» y «Fuente». Los archivos de entrada se mantienen aparte.
