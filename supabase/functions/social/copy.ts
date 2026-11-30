// Words for social posts, one entry per story, keyed by the story's slug. Written by hand from each Reel's own
// opening, so none of them gives away an ending. A story with no entry here falls back to its title and hook.
//   yt_title  the YouTube title: the story's title, then its key proper noun.
//   yt_setup  two or three sentences that set the story up, for the YouTube description.
//   ig_line   one plain sentence of what the story is about, for the Instagram caption.
//   ig_hook   a shorter first line for Instagram, only where the story's own hook runs past 125 characters.
//   skip_open how many words of attribution to drop from the start of the video ("According to one account," is 4).
//             Only set where the rest of the sentence stays accurate on its own. Left out, nothing is dropped.
export type Words = { yt_title: string; yt_setup: string; ig_line: string; ig_hook?: string; skip_open?: number };

export const COPY: Record<string, Words> = {
  "why-did-people-sell-their-wives": {
    "yt_title": "Why did people sell their wives? | Wenlock Market",
    "yt_setup": "In England, husbands once sold their wives at public markets. In 1830, at Wenlock Market, a woman called Mattie was sold for two shillings and sixpence, and she insisted on it. The sale had no basis in English law.",
    "ig_line": "The strange history of wife selling in England, an old custom with no basis in law."
  },
  "the-gambler-who-ran-frances-finances": {
    "yt_title": "The gambler who ran France's finances | John Law",
    "yt_setup": "In 1694, the Scottish gambler John Law killed a man in a duel in London's Bloomsbury Square. He was sentenced to death for murder, then escaped prison. He went on to run the finances of France.",
    "ig_line": "The true story of John Law, the Scottish gambler who took charge of French finance."
  },
  "the-concrete-that-can-heal-its-own-cracks": {
    "yt_title": "The concrete that can heal its own cracks | Rome",
    "yt_setup": "Three Roman piers still stand at the old port of Cosa, more than 2,100 years after they were built. Their underwater concrete is in excellent condition. Researchers think the cracks may hold part of the explanation.",
    "ig_line": "Roman concrete, ancient engineering and the science of why it has lasted so long in seawater.",
    "ig_hook": "Some Roman harbor concrete has survived more than 2100 years, and the cracks may be part of the reason."
  },
  "the-philosopher-who-prescribed-water-steeped-in-tar": {
    "yt_title": "The philosopher who prescribed water steeped in tar | Berkeley",
    "yt_setup": "In 1744, the philosopher George Berkeley, Bishop of Cloyne, published a book promoting tar water, a drink made with pine tar. He argued it could be a remedy for disease. It outsold everything else he wrote in his lifetime.",
    "ig_line": "Medical history, George Berkeley and the 18th century craze for tar water."
  },
  "the-fish-that-lives-without-red-blood": {
    "yt_title": "The fish that lives without red blood | Antarctic icefish",
    "yt_setup": "The crocodile icefish of Antarctica has colorless blood. It has no hemoglobin, the protein that makes ordinary blood red and carries oxygen. As far as we know, no other vertebrate goes without it as an adult.",
    "ig_line": "Marine biology in Antarctica: the crocodile icefish, the only known vertebrate without hemoglobin."
  },
  "the-doctor-who-removed-his-own-appendix": {
    "yt_title": "The doctor who removed his own appendix | Leonid Rogozov",
    "yt_setup": "In April 1961, the surgeon Leonid Rogozov was the only doctor at a Soviet station in Antarctica. Then he became the patient. He was 27 years old and had to operate on himself.",
    "ig_line": "The true story of Leonid Rogozov, the Soviet surgeon who operated on himself in Antarctica."
  },
  "the-man-who-sold-the-brooklyn-bridge": {
    "yt_title": "The man who sold the Brooklyn Bridge | George C. Parker",
    "yt_setup": "George C. Parker was a New York con man who sold the Brooklyn Bridge to people who believed it was his to sell. Some buyers reportedly tried to collect tolls from the people crossing it. Police had to tell them the sale was a fraud.",
    "ig_line": "New York history and one of the most famous cons of all time, the sale of the Brooklyn Bridge.",
    "ig_hook": "His buyers thought they owned the Brooklyn Bridge, until they tried to collect the tolls."
  },
  "the-octopus-that-carries-a-coconut": {
    "yt_title": "The octopus that carries a coconut | Indonesia",
    "yt_setup": "On a seabed in Indonesia, researchers filmed a small octopus collecting coconut shells that people had thrown away. The coconut octopus carried the halves as far as twenty meters across the sea floor. Then it did something with them.",
    "ig_line": "Marine biology and animal tool use: the coconut octopus of Indonesia."
  },
  "the-library-that-lends-people": {
    "yt_title": "The library that lends people | Human Library",
    "yt_setup": "At Denmark's Roskilde Festival in 2000, a library opened with people in place of books. Visitors could borrow a person for a conversation. It was called the Human Library, and it was started by an anti-violence youth group.",
    "ig_line": "The story of the Human Library, the Danish idea that lets you borrow a person and ask them anything."
  },
  "the-actress-who-ran-a-bank-in-a-nightgown": {
    "yt_title": "The actress who ran a bank in a nightgown | Adele Spitzeder",
    "yt_setup": "In 19th century Munich, the former actress Adele Spitzeder ran a private bank from her house, wearing a red nightgown and a cross. Crowds lined up outside to hand her their savings. She told customers she offered no security for their money.",
    "ig_line": "Financial history from Bavaria: Adele Spitzeder, the actress who became a banker."
  },
  "the-particles-that-outrun-light-in-water": {
    "yt_title": "The particles that outrun light in water | Cherenkov",
    "yt_setup": "Some people having radiation treatment for brain cancer report seeing flashes of blue light. In 2019, researchers pointed a special camera at patients' eyes and detected a glow. It was Cherenkov light, the same blue glow seen in a nuclear reactor.",
    "ig_line": "Particle physics explained: Cherenkov radiation and how particles can outrun light in water without breaking Einstein's speed limit.",
    "ig_hook": "The blue glow in a nuclear reactor comes from particles moving faster than light does in water."
  },
  "the-nobles-who-fell-into-a-cesspit": {
    "yt_title": "The nobles who fell into a cesspit | Erfurt, 1184",
    "yt_setup": "In 1184, nobles gathered in the German city of Erfurt for a court day held by the 18 year old King Henry VI. The meeting was meant to settle a land dispute. It ended in one of the strangest disasters of the Middle Ages.",
    "ig_line": "Weird medieval history from Germany: the Erfurt latrine disaster of 1184."
  },
  "the-urinal-that-became-a-landmark-of-art": {
    "yt_title": "The urinal that became a landmark of art | Duchamp",
    "yt_setup": "In April 1917, a porcelain urinal signed R. Mutt was submitted to a New York art exhibition under the title Fountain. The show had promised to accept work from anyone who paid the six dollar fee. The urinal never made it onto the floor.",
    "ig_line": "Art history, Marcel Duchamp and Fountain, the most argued over object in modern art.",
    "ig_hook": "An art show promised to accept every paying artist's work. Then a urinal arrived, signed R. Mutt."
  },
  "why-the-universe-has-so-little-antimatter": {
    "yt_title": "Why the universe has so little antimatter",
    "yt_setup": "Your body produces roughly four thousand particles of antimatter every day, from the potassium naturally inside you. Each one soon meets an electron and annihilates. Physicists still cannot explain why the universe contains so little of it.",
    "ig_line": "Particle physics and cosmology: positrons, potassium-40 and the mystery of the missing antimatter."
  },
  "the-fake-death-that-moved-the-stock-market": {
    "yt_title": "The fake death that moved the stock market | Napoleon",
    "yt_setup": "On a February morning in 1814, a man in uniform arrived at the Ship Inn in Dover with news that Napoleon was dead. He called himself Colonel du Bourg. Neither his name nor his news was true, and London's stock market was about to hear it.",
    "ig_line": "Financial history: the Great Stock Exchange Fraud of 1814 and a false report of Napoleon's death."
  },
  "the-doctor-who-gave-a-boy-lambs-blood": {
    "yt_title": "The doctor who gave a boy lamb's blood | Jean-Baptiste Denis",
    "yt_setup": "On June 15, 1667, the French physician Jean-Baptiste Denis ran blood from a lamb's artery into the arm of a fifteen year old boy. It was the first documented transfusion of animal blood into a person. The boy recovered.",
    "ig_line": "Medical history: Jean-Baptiste Denis and the first blood transfusion into a human.",
    "ig_hook": "In 1667, a French doctor put lamb's blood into a teenage boy, and the boy recovered."
  },
  "the-weld-that-needs-no-heat": {
    "yt_title": "The weld that needs no heat | Cold welding",
    "yt_setup": "Bring two ultrathin gold wires into contact and, within seconds, they weld together. No heat, no melting and almost no pressure. The effect is called cold welding, and it worries spacecraft designers.",
    "ig_line": "Materials science and nanotechnology: how cold welding joins metal without heat.",
    "ig_hook": "Two clean pieces of metal can join without melting. It worries spacecraft designers."
  },
  "the-jellyfish-that-can-grow-young-again": {
    "yt_title": "The jellyfish that can grow young again | Turritopsis",
    "yt_setup": "In 1992, an Italian scientist reportedly left some jellyfish without food over a weekend. What followed revealed an animal that can return to an earlier stage of its own life. The jellyfish is Turritopsis dohrnii, about four and a half millimetres across.",
    "ig_line": "Marine biology: Turritopsis dohrnii, often called the immortal jellyfish."
  },
  "the-mussels-that-stole-peoples-memories": {
    "yt_title": "The mussels that stole people's memories | Canada, 1987",
    "yt_setup": "In late 1987, more than a hundred people in eastern Canada fell ill after eating mussels. Three elderly patients died, and some survivors were left with lasting memory loss. It was a form of poisoning that had never been described before.",
    "ig_line": "Marine biology and medicine: the 1987 Canadian mussel poisoning that damaged people's memories.",
    "ig_hook": "After a deadly meal of mussels, Canadian scientists raced to identify a poison that damages memory."
  },
  "why-people-drilled-holes-in-skulls": {
    "yt_title": "Why people drilled holes in skulls | Trepanning",
    "yt_setup": "In 1970, Amanda Feilding took a dental drill to her own skull and made a short film about it. She believed an opening might help sustain a higher state of consciousness. The practice is called trepanning, and it is far older than she was.",
    "ig_line": "The history of trepanning, from ancient skulls that healed to a 1970 art film.",
    "ig_hook": "People have drilled holes in skulls since ancient times. In 1970, one woman drilled her own."
  },
  "the-neutrinos-that-appeared-to-beat-light": {
    "yt_title": "The neutrinos that appeared to beat light | OPERA",
    "yt_setup": "In 2011, the OPERA experiment found that particles called neutrinos appeared to arrive 60.7 nanoseconds earlier than light could have. If that was real, they had traveled faster than light. That would challenge special relativity, a cornerstone of physics.",
    "ig_line": "Particle physics: the OPERA experiment and the neutrinos that seemed to travel faster than light.",
    "ig_hook": "A beam of particles appeared to arrive before light could have. A repeat test seemed to confirm it."
  },
  "the-cheese-that-comes-with-jumping-maggots": {
    "yt_title": "The cheese that comes with jumping maggots | Casu martzu",
    "yt_setup": "Casu martzu is a sheep's milk cheese from Sardinia that is served with live maggots in it. Disturb one and it can launch itself as far as six inches. Diners hold a hand over the sandwich to stop them leaping away.",
    "ig_line": "Food history from Sardinia: casu martzu, the cheese served with live maggots.",
    "ig_hook": "On a Sardinian cheese sandwich, the maggots are not an accident, and they can jump."
  },
  "the-cult-that-released-nerve-gas-on-a-subway": {
    "yt_title": "The cult that released nerve gas on a subway | Aum Shinrikyo",
    "yt_setup": "After a nerve gas attack in the Japanese city of Matsumoto, police received an anonymous warning that named the religious movement Aum Shinrikyo. It imagined what sarin could do in a crowded subway. Months later, on March 20, 1995, it happened in Tokyo.",
    "ig_line": "The history of Aum Shinrikyo and the 1995 Tokyo subway sarin attack.",
    "ig_hook": "Before the Tokyo subway attack, police got a warning that named the cult and imagined what would happen."
  },
  "the-housing-project-with-a-500-year-old-rent": {
    "yt_title": "The housing project with a 500-year-old rent | Fuggerei",
    "yt_setup": "The Fuggerei in Augsburg, Bavaria, is described as the world's oldest social housing complex still in use. A year's rent is one Rhenish gulden, about 88 euro cents. Residents are also expected to say three prayers every day.",
    "ig_line": "German history: the Fuggerei in Augsburg, where the rent has not changed in 500 years.",
    "ig_hook": "In a walled neighborhood in Germany, a year's rent costs less than a euro. Tenants also owe three daily prayers."
  },
  "the-magic-book-that-promised-knowledge-from-angels": {
    "yt_title": "The magic book that promised knowledge from angels | Ars Notoria",
    "yt_setup": "The Ars Notoria was a medieval book that promised a shortcut to learning through ritual, with the help of angels. A French Benedictine monk, John of Morigny, wrote his own version. His critics said its figures looked too much like necromancy.",
    "ig_line": "Occult history and medieval magic: the Ars Notoria and the monk John of Morigny.",
    "ig_hook": "A medieval book promised that prayer, fasting and strange diagrams could bring knowledge from angels."
  },
  "the-gold-mine-that-fooled-40-000-investors": {
    "yt_title": "The gold mine that fooled 40,000 investors | Bre-X",
    "yt_setup": "Bre-X was a small Canadian mining company that bought a patch of Indonesian jungle near the Busang River, hoping to find gold. Its early tests found none. Then, days before the licence expired, its chief geologist said he knew exactly where to drill.",
    "ig_line": "Financial history: Bre-X, Busang and the biggest gold mining scandal of the 1990s.",
    "ig_hook": "A Canadian company claimed a fortune in Indonesian gold. Its early tests had found none."
  },
  "the-sewer-alligators-that-became-a-legend": {
    "yt_title": "The sewer alligators that became a legend | New York",
    "yt_setup": "In 1935, sewer inspectors reported seeing alligators beneath New York City, at least according to Teddy May, the Commissioner of Sewers. He did not believe them. He thought his men were drinking on the job, so he sent people to watch them.",
    "ig_line": "Urban legends and New York history: where the story of alligators in the sewers comes from.",
    "ig_hook": "A sewer commissioner thought his workers were drinking when they reported alligators under New York."
  },
  "the-restaurant-that-funded-a-spiritual-commune": {
    "yt_title": "The restaurant that funded a spiritual commune | Father Yod",
    "yt_setup": "In early 1970s Los Angeles, a man called Father Yod ran a vegetarian restaurant on the Sunset Strip. He also fronted a psychedelic band made up of his followers, the Source Family. The restaurant's earnings supported them all in a Hollywood mansion.",
    "ig_line": "1970s Los Angeles history: Father Yod, the Source Family and their Sunset Strip restaurant.",
    "ig_hook": "On the Sunset Strip, a vegetarian restaurant supported a spiritual family living in a Hollywood mansion."
  },
  "why-people-fear-poisoned-halloween-candy": {
    "yt_title": "Why people fear poisoned Halloween candy | Texas, 1974",
    "yt_setup": "On Halloween in 1974, an eight year old boy in Texas died after eating a Pixy Stix laced with cyanide. The case became one of the most notorious poisoned candy stories in America. The stranger people blamed for it did not exist.",
    "ig_line": "Urban legends and true crime: where the fear of poisoned Halloween candy comes from."
  },
  "the-war-that-lasted-less-than-an-hour": {
    "yt_title": "The war that lasted less than an hour | Zanzibar",
    "yt_setup": "On the morning of August 27, 1896, Britain and the Sultanate of Zanzibar went to war over who should sit on the throne. The fighting ended at 9:46. It is described as the shortest recorded war in history.",
    "ig_line": "Military history: the Anglo-Zanzibar War of 1896, the shortest war ever recorded.",
    "ig_hook": "A dispute over Zanzibar's throne ended in the shortest recorded war, with roughly 500 casualties."
  },
  "the-goat-king-that-became-a-navy-mascot": {
    "yt_title": "The goat king that became a navy mascot | King Puck",
    "yt_setup": "Every year, the Irish town of Killorglin crowns a goat as King Puck at Puck Fair. In 1905, an Irish-American fraternal order bought that year's king. After a legal dispute, he ended up on a United States warship.",
    "ig_line": "Irish history and folklore: Puck Fair, King Puck and the goat who joined the US Navy."
  },
  "the-rats-that-had-a-defense-lawyer": {
    "yt_title": "The rats that had a defense lawyer | Autun, France",
    "yt_setup": "In Autun, France, rats accused of destroying a province's barley crop were summoned to a church court. They did not show up. Their lawyer, the jurist Barthelemy de Chasseneuz, argued that they feared for their lives.",
    "ig_line": "Legal history: animal trials in medieval and early modern France."
  },
  "the-ocean-sound-that-mimicked-a-monster": {
    "yt_title": "The ocean sound that mimicked a monster | The Bloop",
    "yt_setup": "In 1997, underwater sensors picked up a sound rising through the deep ocean, powerful enough to be heard more than three thousand miles away. NOAA called it the Bloop. A researcher said its audio profile resembled that of a living creature.",
    "ig_line": "Ocean science and unexplained sounds: NOAA and the mystery of the Bloop."
  },
  "the-will-that-started-a-baby-race": {
    "yt_title": "The will that started a baby race | Charles Vance Millar",
    "yt_setup": "Charles Vance Millar was a Toronto lawyer and a practical joker. His will left the largest share of his estate to the woman in the city who had the most babies in the ten years after his death. It started a race.",
    "ig_line": "Canadian history: Charles Vance Millar's will and Toronto's Great Stork Derby."
  }
};
