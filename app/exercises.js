'use strict';
/*
 * Übungsbibliothek.
 * Neue Übung = neues Objekt in EXERCISES. `diagram` verweist auf eine Zeichenfunktion in app.js (DIAGRAMS),
 * `diagramOpts` steuert die Varianten (Feldspieler pro Team, Anzahl Joker).
 * Gruppe A / Gruppe B werden in der Grafik automatisch in den gewählten Leibchenfarben gezeichnet.
 * `players` = Spieler total (für die Anzeige und den Filter „Spieler heute“).
 */
const TEAM = { name: 'U9 Lamine Yamal', crest: 'icons/crest.webp' };
const JOKER = { name: 'Joker', color: '#ffd23f', text: '#1d1600' };

/* Diagonalspiel: `field` Feldspieler pro Team (+2 Aussenspieler), `jokers` neutrale Spieler in der Mitte */
function diagonalspiel(id, field, jokers) {
  const team = `${field}+2`;
  return {
    id,
    title: 'Diagonalspiel',
    format: [team, 'gegen', team],
    jokers,
    focus: 'Ballbesitz-Training',
    players: 2 * (field + 2) + jokers,
    defaultSec: 240,
    diagram: 'diagonal',
    diagramOpts: { field, jokers },
    legendZone: 'Ecke = Aussenzone',
    steps: [
      'Anspiel auf einen Aussenspieler der eigenen Mannschaft in einer Ecke.',
      'Der Aussenspieler legt zurück ins Feld, das Team spielt weiter.',
      'Kombination zur gegenüberliegenden Ecke, zum zweiten Aussenspieler des Teams.',
    ],
    jokerRules: jokers ? [
      jokers === 1
        ? 'Der Joker in der Mitte spielt immer mit dem Team, das den Ball hat.'
        : 'Die beiden Joker in der Mitte spielen immer mit dem Team, das den Ball hat.',
      'So ist das ballbesitzende Team im Feld in Überzahl.',
    ] : null,
    points: [
      'Beide Aussenspieler des Teams angespielt, ohne dass der Gegner den Ball erobert = 1 Punkt.',
      'Verliert ein Team den Ball, beginnt die Zählung von vorn.',
    ],
    note: jokers ? 'Aufgaben, Positionen und Joker regelmässig tauschen.' : 'Aufgaben und Positionen regelmässig tauschen.',
    source: 'Idee nach: Best of Fussballtraining, Übung 4.3.6 (S. 218)',
  };
}

const EXERCISES = [
  diagonalspiel('diagonal-3-1j', 3, 1),
  diagonalspiel('diagonalspiel', 4, 0), // ursprüngliche Übung (ID bleibt, damit die eingestellte Dauer erhalten bleibt)
  diagonalspiel('diagonal-3-2j', 3, 2),
  diagonalspiel('diagonal-4-1j', 4, 1),
  diagonalspiel('diagonal-4-2j', 4, 2),
];
