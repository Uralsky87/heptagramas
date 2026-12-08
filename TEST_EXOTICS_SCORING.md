# Puntuación de Exóticos

En desarrollo se puede ejecutar `testExoticsScoring()` en la consola. La misma prueba forma parte de `npm run test-progress-safety`. Llama a la función de puntuación del juego y lanza un error si el resultado difiere.

## Comprobación en el tablero

1. Aceptar palabras válidas de tres a diez letras y comparar el saldo con la tabla. Para un SuperHepta, sumar 60 P a la base. Con puntos dobles, se duplica la recompensa de la palabra, incluido el SuperHepta.
2. Anotar el saldo con nueve palabras. La décima añade la recompensa por la palabra y 150 P por el hito. Comprobar los hitos sucesivos y el bono único de 250 P por llegar al 50 % del tablero.
3. Reintentar una palabra ya aceptada y comprobar el saldo, los contadores, el multiplicador y los hitos. Repetir tras recargar y continuar la partida.
4. Comprobar que el aviso de aceptación y el panel muestran los puntos obtenidos. Una palabra descubierta por primera vez debe aparecer también en la colección de la edición.
5. Contrastar el saldo antes y después de comprar una habilidad, cambiar de tablero y visitar el estudio. Volver desde el estudio debe restaurar los recursos exactos.

### Puntos por palabra
```
3 letras: 20 P
4 letras: 25 P
5 letras: 30 P
6 letras: 35 P
7 letras: 45 P
8 letras: 55 P
9 letras: 60 P (55 + 5)
10 letras: 65 P (55 + 10)
...
```

### SuperHepta
```
Puntos = Puntos_base + 60
Ejemplo: palabra de 7 letras SuperHepta = 45 + 60 = 105 P
```

### Hitos cada 10 palabras (hasta 100)
```
10 palabras: +150 P
20 palabras: +225 P
30 palabras: +340 P
40 palabras: +510 P
50 palabras: +765 P
60 palabras: +1147 P
70 palabras: +1720 P
80 palabras: +2580 P
90 palabras: +3870 P
100 palabras: +5805 P
110+ palabras: +0 P (CAP)
```
