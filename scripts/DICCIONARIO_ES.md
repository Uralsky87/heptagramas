# Diccionario español

La edición `es1` contiene 698.880 claves de tablero y 817.295 grafías. Hay 675.569 claves con al menos una acepción explícita, incluidas las descripciones gramaticales de las conjugaciones. Las otras 23.311 remiten a un lema documentado en las tablas de género y número. El paquete se consulta localmente y la PWA lo guarda durante la instalación. Su procedencia y la licencia del léxico se detallan en [FUENTES.txt](../public/es/lexico-1/FUENTES.txt).

## Criterios de admisión

Se admiten entradas en español de categorías léxicas jugables y las formas de género y número recogidas expresamente en las tablas de un artículo admitido. Se requiere una grafía en minúsculas de al menos tres letras. Quedan fuera nombres propios, afijos aislados, abreviaturas, locuciones, entradas de otros idiomas y acepciones marcadas como grafías erróneas. Una grafía puede ser válida por una acepción y coincidir con una abreviatura o con un afijo. Las tildes y la diéresis se conservan en la ficha. Cada secuencia de fichas del tablero puntúa una vez.

## Cobertura frente a los repertorios anteriores

Las fichas incluyen además 272 grafías de afijos documentados que coinciden con claves jugables. Por ejemplo, al consultar «oso» se lee el sustantivo y, en un apartado propio, el sufijo «-oso». El sufijo no añade puntos.

De las 109.735 claves jugables antiguas, 66.256 aparecen en esta edición. La diferencia incluye palabras por revisar. Que falte una entrada en Wikcionario no determina su validez. En los 511 tableros históricos examinados, 11.591 de las 16.373 soluciones distintas disponen de ficha nueva. Los eventos también pueden ofrecer definiciones propias.

Se usaron las entradas base en minúsculas del corrector RLA-ES para una comprobación independiente. Coinciden 36.763 de las 54.188 claves filtradas. La comparación usa la grafía base anterior a las marcas de Hunspell. No mide la cobertura de todas sus flexiones. Para ampliar el repertorio, las palabras antiguas que también constan en RLA-ES son candidatas prioritarias para buscar una ficha con categoría, fuente y permiso de redistribución.

## Reconstrucción y futuras ediciones

Los archivos que necesita la app están en `public/es/lexico-1/` y el catálogo de tableros, en `src/data/puzzles-es1.json`. La compilación normal los verifica y usa directamente. Las copias locales de los dos originales descargados están en `data/source-cache/es1/`, fuera del paquete móvil y de Git. Para una conservación independiente se pueden respaldar ambos originales junto con sus huellas, fijadas en el generador. La descarga de Kaikki se renueva periódicamente.

```sh
python scripts/buildSpanishLexicon.py data/source-cache/es1/es-extract.jsonl.gz data/source-cache/es1/rla.dic
npm run build
npm run test-progress-safety
```

El generador comprueba las huellas SHA-256 antes de procesar las fuentes. La compilación comprueba las huellas del contenido léxico descomprimido y de los tableros, recorre todas las fichas y resuelve todos los tableros nuevos. Las pruebas de navegador cubren la recuperación de partidas y la consulta de fichas.

Una ampliación que cambie las soluciones requiere un identificador de edición nuevo, su propio paquete y nuevos identificadores de tablero. El diario resuelve primero la sesión guardada. El clásico selecciona la edición del progreso de esa casilla. Una partida exótica conserva la edición anotada al crearla. Los eventos publicados siguen vinculados al repertorio original para conservar sus palabras, recompensas y objetivos.
