// Hier trägst du deine Angaben ein. Alles andere auf der Seite passt sich an.
// Leere Felder ('') werden ausgeblendet oder als "noch offen" angezeigt.
window.ANGABEN = {
  name: '',          // z. B. 'Vorname Nachname' – erscheint oben und im Impressum
  region: '',        // z. B. 'Köln und Umgebung'
  email: '',         // hierhin gehen die Anfragen
  telefon: '',       // z. B. '+49 …'
  whatsapp: '',      // nur Ziffern mit Ländervorwahl, z. B. '49…'
  anschrift: '',     // fürs Impressum: Straße, PLZ und Ort

  ueberMich: '',     // ein paar Sätze über dich
  foto: '',          // z. B. 'foto.jpg' (Datei in diesen Ordner legen)
  hoerproben: [      // z. B. { titel: 'Hallelujah', datei: 'hallelujah.mp3' }
  ],

  // Die Lieder sind Vorschläge: Lass nur stehen, was du wirklich singst.
  programm: [
    { moment: 'Einzug', text: 'Alle stehen auf, die Tür geht auf. Das erste Lied trägt euch nach vorn.',
      lieder: ['A Thousand Years', 'Hallelujah', 'Ave Maria'] },
    { moment: 'Ringtausch', text: 'Ein ruhiges Stück für den Moment, in dem niemand reden möchte.',
      lieder: ['Das Beste', 'Can’t Help Falling in Love', 'Make You Feel My Love'] },
    { moment: 'Auszug', text: 'Jetzt darf es groß werden. Verheiratet, Applaus, raus in die Sonne.',
      lieder: ['Ja', 'Oh Happy Day', 'Signed, Sealed, Delivered'] },
    { moment: 'Sektempfang', text: 'Leichte Lieder zum Anstoßen, während ihr alle umarmt.',
      lieder: ['La Vie en rose', 'Fly Me to the Moon', 'Isn’t She Lovely'] },
    { moment: 'Eröffnungstanz', text: 'Euer Lied, live gesungen, während ihr tanzt.',
      lieder: ['Perfect', 'At Last', 'Thinking Out Loud'] },
  ],
};
