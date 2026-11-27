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

/* Verlagerungsspiel: drei Teams, Feld in Zone A und B; `perTeam` Spieler pro Team, `jokers` 0 oder 2 (je einer pro Zone) */
function verlagerung(id, perTeam, jokers) {
  const t = String(perTeam);
  return {
    id,
    title: 'Verlagerungsspiel',
    teams: 3,
    format: [t, t, t],
    jokers,
    focus: 'Spielverlagerung',
    players: 3 * perTeam + jokers,
    defaultSec: 240,
    diagram: 'zones',
    diagramOpts: { perTeam, jokers },
    steps: [
      jokers
        ? 'Feld in zwei Zonen teilen (A und B). In jeder Zone steht ein Joker.'
        : 'Feld in zwei Zonen teilen (A und B).',
      'Team {A} spielt in Zone A, Team {B} in Zone B – beide sind zuerst in Ballbesitz.',
      'Team {C} verteidigt in der Zone, in der der Ball ist: Ballberührung bzw. Balleroberung.',
      'Das Team mit dem Ball kombiniert und verlagert das Spiel in die andere Zone. Die Verteidiger verschieben mit.',
      'Aufgabenwechsel bei jeder Balleroberung: Wer den Ball verliert, verteidigt. Neuer Ball vom Trainer.',
    ],
    jokerRules: jokers ? [
      'Je ein Joker pro Zone. Er spielt immer mit dem Team, das in seiner Zone den Ball hat.',
      `So spielt das ballbesitzende Team in seiner Zone ${perTeam}+1 gegen ${perTeam}.`,
    ] : null,
    points: [
      'Gelungene Verlagerung (Ball kommt in der anderen Zone an) = 1 Punkt für das Team, das verlagert.',
      'Balleroberung = 1 Punkt für das verteidigende Team.',
    ],
    variants: [
      'Verlagerung nur mit direktem Spiel (ein Kontakt).',
      jokers ? 'Verlagerung nur auf den Joker der anderen Zone.' : 'Verlagerung nur auf einen bestimmten Spieler.',
    ],
    note: 'Teams und Aufgaben regelmässig tauschen.',
    source: 'Idee nach: Best of Fussballtraining, Übung 4.3.8 (S. 220)',
  };
}

EXERCISES.push(
  verlagerung('verlagerung-2', 2, 0),
  verlagerung('verlagerung-2-2j', 2, 2),
  verlagerung('verlagerung-3', 3, 0),
  verlagerung('verlagerung-3-2j', 3, 2),
);
