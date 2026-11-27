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

/* Positionsspiel (PSS 2): `perTeam` Spieler pro Team, `jokers` 1 oder 2 in der Mitte */
function positionsspiel(id, perTeam, jokers) {
  const t = String(perTeam);
  return {
    id,
    title: 'Positionsspiel',
    format: [t, 'gegen', t],
    jokers,
    focus: 'Ballbesitz-Training',
    players: 2 * perTeam + jokers,
    defaultSec: 240,
    diagram: 'position',
    diagramOpts: { perTeam, jokers },
    steps: [
      perTeam === 4
        ? 'Team {A} besetzt die Aussenpositionen (eine pro Seite) und spielt in Ballbesitz.'
        : 'Team {A} besetzt drei Aussenpositionen und spielt in Ballbesitz.',
      'Team {B} spielt innen und versucht, den Ball zu erobern.',
      jokers === 1
        ? 'Der Joker in der Mitte spielt immer mit dem Team, das den Ball hat.'
        : 'Die zwei Joker in der Mitte spielen immer mit dem Team, das den Ball hat.',
      'Ballgewinn: Rollen tauschen – jetzt hält Team {B} den Ball.',
    ],
    jokerRules: [
      `So spielt das ballbesitzende Team ${perTeam}+${jokers} gegen ${perTeam}.`,
      'Tipp: Einen Spieler, der sich noch schwertut, bewusst als Joker in der Mitte einsetzen.',
    ],
    points: [
      '6 Pässe in Folge ohne Ballverlust = 1 Punkt.',
      'Verliert ein Team den Ball, beginnt die Zählung von vorn.',
    ],
    coaching: [
      'Immer mindestens zwei Passlinien anbieten, wenn ein Mitspieler den Ball hat.',
      'Pass: den besten Moment abwarten – Mitspieler und Gegner beachten.',
      'Ballschutz: den Körper zwischen Ball und Gegner bringen.',
      'Verteidigen: in die Räume laufen oder dort bleiben, um Passwege zu unterbrechen.',
      'Laut sein und miteinander reden.',
    ],
    note: 'Feldgrösse nach Spielerzahl anpassen.',
    source: 'Aus dem Trainingsplan U9 Lamine Yamal, PSS 2 (4×4+1)',
  };
}

EXERCISES.push(
  positionsspiel('position-3-1j', 3, 1),
  positionsspiel('position-3-2j', 3, 2),
  positionsspiel('position-4-1j', 4, 1),
  positionsspiel('position-4-2j', 4, 2),
);

/* Positionsspiel mit Fokus Pressing (Trainingsplan 01.–02.10.25, PSS 2): 4 gegen 4 + 3 Joker */
EXERCISES.push({
  id: 'pressing-4-3j',
  title: 'Positionsspiel',
  format: ['4', 'gegen', '4'],
  jokers: 3,
  focus: 'Fokus Pressing',
  players: 11,
  defaultSec: 240,
  diagram: 'pressing',
  legendZone: null,
  steps: [
    'Feld 14 × 17 m. Je ein Joker an den beiden Stirnseiten, einer in der Mitte.',
    'Team {A} ist in Ballbesitz und versucht, mit den 3 Jokern den Ball zu halten.',
    'Team {B} presst und versucht, den Ball zu erobern.',
    'Nach der Balleroberung den Ball sichern – dann ist Team {B} mit den Jokern in Ballbesitz.',
  ],
  jokerRules: [
    'Die 3 Joker spielen immer mit dem Team in Ballbesitz: 4+3 gegen 4.',
    'Der Joker in der Mitte (CM) sucht die Position im Rücken der Verteidiger.',
  ],
  points: [
    '6 Pässe in Folge = 1 Punkt für das Team in Ballbesitz.',
    'Ball erobert und gesichert = 1 Punkt für das pressende Team.',
  ],
  coachBlocks: [
    { title: 'Ballbesitz', items: [
      'Spiel über den Dritten: den Ball über einen Mitspieler zu dem bringen, den man direkt nicht anspielen kann.',
      'Offene Körperstellung.',
      'Positionen in Ballbesitz halten.',
      'Pass und Ballannahme: die Absicht verstecken, um den Gegner zu überraschen.',
    ] },
    { title: 'Pressing', items: [
      'Im Bogen anlaufen, um eine Seite zu schliessen.',
      'Einer muss nur steuern.',
      'Alle pressen durch.',
      'Den richtigen Moment erkennen, um den Abstand zum Ballführenden zu verkürzen oder zu vergrössern.',
      'Nach der Balleroberung: Ball sichern.',
    ] },
  ],
  note: 'Variante aus dem Plan: 5 gegen 5 + 3 Joker.',
  source: 'Aus dem Trainingsplan U9 Lamine Yamal, 01.–02.10.25, PSS 2 (4×4+3, Fokus Pressing)',
});
