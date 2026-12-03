"""Writes the part prompts of each UI direction as <direction>/<part>.txt."""
import pathlib

HERE = pathlib.Path(__file__).parent

STYLE = ("Flat 2D mobile game user interface asset, cartoon sticker style: very thick uniform "
         "dark brown-black outline, flat solid colours, exactly one hard-edged cel shadow tone on the "
         "lower and right side, small crisp highlight, no gradients, no noise, no grain, no photo texture. "
         "Straight-on front view, perfectly symmetrical left to right, not tilted, no perspective, no 3D angle. "
         "No text, no letters, no numbers, no symbols, no icons, no people, no person, no character, no hands, "
         "no animals, no plants. Isolated on a plain pure white background, nothing else in the image, "
         "no shadow on the background. ")
NINE = ("Every frame is built so it can be stretched: the centre is one completely plain flat colour with "
        "nothing on it, decoration sits only in the four corners, and the long straight edges are plain even "
        "bands that look the same all along their length. ")

D = {
 "lacquer": dict(
  mat="dark red-brown lacquered wood with polished gold metal trim, like the name plaque over a temple gate",
  panel="A single large empty rectangular frame panel, wide landscape shape. A raised border of dark "
        "lacquered wood (very dark brown, almost black-brown) with a thin polished gold inlay line running "
        "along the inside of the border, and small gold metal corner caps shaped like simple cloud scrolls "
        "on the four corners. The big centre is flat plain dark brown lacquer (#33221c), empty.",
  header="A single wide horizontal title header plaque, much wider than tall: a dark lacquered wood board "
         "with a gold metal rim, its left and right ends curl into small gold cloud-scroll volutes. The middle "
         "of the board is flat plain dark red lacquer, empty, for a title to sit on.",
  cards="Four identical empty card frames stacked vertically with white space between them, each a wide "
        "landscape rectangle about three times wider than tall. Each card is a dark lacquered wood board with "
        "a flat plain dark brown centre, a coloured metal trim border and small metal corner caps. The four "
        "cards are exactly the same shape and differ only in the colour of the metal trim and corner caps: "
        "first slate blue, second saffron orange, third jade green, fourth bright shining gold.",
  buttons="Four identical empty wide rounded-rectangle buttons stacked vertically with white space between "
          "them, each about three times wider than tall, made of glossy lacquer with a thin gold rim, a flat "
          "face and a thick darker lip underneath like a pressable key. Same shape, different lacquer colour, "
          "top to bottom: saffron orange, jade green, copper brown, warm grey.",
  tabbar="Two separate objects with white space between them. Top: a very long thin horizontal bar strip, "
         "about eight times wider than tall, made of dark lacquered wood with a thin gold line along its top "
         "edge, plain flat dark centre, small gold caps at the two ends. Bottom: a single square plaque that "
         "looks selected and raised, saffron-gold lacquer with a thick gold rim and small gold corner caps, "
         "flat plain centre.",
  topbar="Two separate objects with white space between them. Top: a long horizontal name plate, about five "
         "times wider than tall, dark lacquered wood with a gold rim and small gold end caps, flat plain dark "
         "centre. Bottom: a short rounded capsule pill, about three times wider than tall, dark lacquer with a "
         "thin gold rim, flat plain dark inside, for a coin counter.",
  progress="Two separate long thin horizontal bars with white space between them, each about ten times "
           "wider than tall, with rounded ends. Top: an empty progress bar track, a dark recessed lacquer "
           "groove with a gold rim and small gold end caps. Bottom: the matching fill bar, bright flat saffron "
           "gold with a thin lighter stripe along its top, rounded ends.",
 ),
 "scroll": dict(
  mat="cream rice paper with black ink brush lines and red ribbon",
  panel="A single large empty rice-paper scroll panel, wide landscape shape: a flat cream paper sheet "
        "(#f1e6cc) with a thin double black ink brush line border just inside its edge, and a round dark "
        "wooden roller rod along the top edge and another along the bottom edge, each rod with small round "
        "knob ends sticking out past the paper. The big centre is plain flat cream paper, empty.",
  header="A single wide red ribbon banner for a title, much wider than tall: a flat red cloth ribbon "
         "(#c8382c) with a thin dark ink outline, its two ends fold back behind it and end in swallowtail "
         "notches. The middle of the ribbon is flat plain red, empty.",
  cards="Four identical empty card frames stacked vertically with white space between them, each a wide "
        "landscape rectangle about three times wider than tall. Each card is a flat cream rice-paper card "
        "with a thick ink brush outline and a coloured paper border strip with small folded paper corner "
        "tabs. The four cards are exactly the same shape and differ only in the colour of the border strip "
        "and corner tabs: first slate blue, second saffron orange, third jade green, fourth bright gold.",
  buttons="Four identical empty wide rounded-rectangle buttons stacked vertically with white space between "
          "them, each about three times wider than tall, made of thick painted card with a bold black ink "
          "brush outline, a flat face and a thick darker lip underneath like a pressable key, a tiny square "
          "red seal stamp shape at the right end. Same shape, different colour, top to bottom: saffron orange, "
          "jade green, copper brown, warm grey.",
  tabbar="Two separate objects with white space between them. Top: a very long thin horizontal strip, about "
         "eight times wider than tall, flat cream rice paper with a thick black ink brush line along its top "
         "edge, plain flat centre. Bottom: a single square tab that looks selected, a red ribbon-cloth plaque "
         "with a thick ink outline and a small folded corner, flat plain centre.",
  topbar="Two separate objects with white space between them. Top: a long horizontal name tag, about five "
         "times wider than tall, flat cream paper with an ink brush outline and small red tassel knots at "
         "both ends, plain centre. Bottom: a short rounded pill, about three times wider than tall, cream "
         "paper with a thick ink outline, plain inside, for a coin counter.",
  progress="Two separate long thin horizontal bars with white space between them, each about ten times "
           "wider than tall, with rounded ends. Top: an empty progress bar track drawn as a thick black ink "
           "brush outline around flat pale paper. Bottom: the matching fill bar, flat saffron orange with an "
           "ink outline, rounded ends.",
 ),
 "jade": dict(
  mat="carved green jade stone set in bronze",
  panel="A single large empty rectangular stone panel, wide landscape shape: a flat slab of deep green "
        "jade stone (#2f5a4b) set into a bronze metal frame with a raised bronze rim, and small bronze corner "
        "brackets shaped like simple cloud scrolls on the four corners. The big centre is plain flat deep "
        "green jade, empty, no veins, no cracks.",
  header="A single wide horizontal title header bar, much wider than tall: a bronze metal bar with a raised "
         "rim, its left and right ends shaped like small bronze cloud scrolls, with a long flat pale jade inlay "
         "in the middle. The middle inlay is plain flat jade, empty.",
  cards="Four identical empty card frames stacked vertically with white space between them, each a wide "
        "landscape rectangle about three times wider than tall. Each card is a flat dark green jade slab "
        "with a plain centre inside a metal rim with small metal corner brackets. The four cards are exactly "
        "the same shape and differ only in the colour of the metal rim and corner brackets: first slate blue "
        "steel, second saffron orange, third pale jade green, fourth bright shining gold.",
  buttons="Four identical empty wide rounded-rectangle buttons stacked vertically with white space between "
          "them, each about three times wider than tall, made of polished stone with a thin bronze rim, a "
          "flat face and a thick darker lip underneath like a pressable key. Same shape, different stone "
          "colour, top to bottom: saffron orange, jade green, copper brown, warm grey.",
  tabbar="Two separate objects with white space between them. Top: a very long thin horizontal bar strip, "
         "about eight times wider than tall, bronze metal with a flat plain deep green jade inlay along its "
         "length. Bottom: a single square plaque that looks selected and raised, pale bright jade inside a "
         "thick bronze rim with small bronze corner brackets, flat plain centre.",
  topbar="Two separate objects with white space between them. Top: a long horizontal name plate, about five "
         "times wider than tall, deep green jade inside a bronze rim with small bronze end scrolls, plain "
         "centre. Bottom: a short rounded capsule pill, about three times wider than tall, bronze rim with a "
         "flat dark jade inside, for a coin counter.",
  progress="Two separate long thin horizontal bars with white space between them, each about ten times "
           "wider than tall, with rounded ends. Top: an empty progress bar track, a dark recessed stone groove "
           "inside a bronze rim. Bottom: the matching fill bar, bright flat pale jade green with a thin lighter "
           "stripe along its top, rounded ends.",
 ),
}

PARTS = ("panel", "header", "cards", "buttons", "tabbar", "topbar", "progress")

if __name__ == "__main__":
    for name, d in D.items():
        (HERE / name).mkdir(exist_ok=True)
        for part in PARTS:
            text = STYLE + NINE + f"Material: {d['mat']}. Object: " + d[part]
            (HERE / name / f"{part}.txt").write_text(text, encoding="utf-8")
    print("ok")
