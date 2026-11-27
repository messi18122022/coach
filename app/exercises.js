'use strict';
/*
 * Übungsbibliothek.
 * Neue Übung = neues Objekt in EXERCISES. `diagram` verweist auf eine Zeichenfunktion in app.js (DIAGRAMS).
 * Gruppe A / Gruppe B werden in der Grafik automatisch in den gewählten Leibchenfarben gezeichnet.
 */
const TEAM = { name: 'U9 Lamine Yamal', crest: 'icons/crest.webp' };

const EXERCISES = [
  {
    id: 'diagonalspiel',
    title: 'Diagonalspiel',
    format: ['4+2', 'gegen', '4+2'],
    focus: 'Ballbesitz-Training',
    players: 12,
    defaultSec: 240,
    diagram: 'diagonal',
    legendZone: 'Ecke = Aussenzone',
    steps: [
      'Anspiel auf einen Aussenspieler der eigenen Mannschaft in einer Ecke.',
      'Der Aussenspieler legt zurück ins Feld, das Team spielt weiter.',
      'Kombination zur gegenüberliegenden Ecke, zum zweiten Aussenspieler des Teams.',
    ],
    points: [
      'Beide Aussenspieler des Teams angespielt, ohne dass der Gegner den Ball erobert = 1 Punkt.',
      'Verliert ein Team den Ball, beginnt die Zählung von vorn.',
    ],
    note: 'Aufgaben und Positionen regelmässig tauschen.',
    source: 'Idee nach: Best of Fussballtraining, Übung 4.3.6 (S. 218)',
  },
];
