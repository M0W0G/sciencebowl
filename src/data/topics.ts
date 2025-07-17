export interface Topic {
  id: string
  name: string
  children?: Topic[]
  description?: string
}

export const topicHierarchy: Topic[] = [
  {
    id: "arts",
    name: "Arts",
    children: [
      {
        id: "visual-arts",
        name: "Visual Arts",
        children: [
          { id: "painting", name: "Painting" },
          { id: "sculpture", name: "Sculpture" },
          { id: "architecture", name: "Architecture" },
          { id: "photography", name: "Photography" },
          { id: "graphic-design", name: "Graphic Design" }
        ]
      },
      {
        id: "music",
        name: "Music",
        children: [
          { id: "classical", name: "Classical (Baroque, Classical, Romantic, Modern)" },
          { id: "jazz", name: "Jazz" },
          { id: "rock-pop", name: "Rock & Pop" },
          { id: "hip-hop-rb", name: "Hip-Hop & R&B" },
          { id: "folk-world", name: "Folk & World Music" }
        ]
      },
      {
        id: "theater-film",
        name: "Theater & Film",
        children: [
          { id: "plays-playwrights", name: "Plays & Playwrights" },
          { id: "musicals", name: "Musicals" },
          { id: "directors", name: "Directors" },
          { id: "actors-actresses", name: "Actors & Actresses" },
          { id: "genres", name: "Genres (Drama, Comedy, Documentary, Animation)" }
        ]
      },
      {
        id: "fine-crafts",
        name: "Fine Crafts",
        children: [
          { id: "ceramics", name: "Ceramics" },
          { id: "textiles", name: "Textiles" },
          { id: "metalwork", name: "Metalwork" }
        ]
      }
    ]
  },
  {
    id: "literature",
    name: "Literature",
    children: [
      {
        id: "periods-movements",
        name: "Periods & Movements",
        children: [
          { id: "ancient-classical", name: "Ancient & Classical" },
          { id: "medieval", name: "Medieval" },
          { id: "renaissance", name: "Renaissance" },
          { id: "romantic", name: "Romantic" },
          { id: "victorian", name: "Victorian" },
          { id: "modern-postmodern", name: "Modern & Postmodern" }
        ]
      },
      {
        id: "forms-genres",
        name: "Forms & Genres",
        children: [
          { id: "poetry", name: "Poetry" },
          { id: "drama", name: "Drama" },
          { id: "novel", name: "Novel" },
          { id: "short-story", name: "Short Story" },
          { id: "epic", name: "Epic" }
        ]
      },
      {
        id: "national-traditions",
        name: "National Traditions",
        children: [
          { id: "british", name: "British" },
          { id: "american", name: "American" },
          { id: "russian", name: "Russian" },
          { id: "french", name: "French" },
          { id: "german", name: "German" },
          { id: "latin-american", name: "Latin American" },
          { id: "asian", name: "Asian" }
        ]
      },
      {
        id: "key-authors-works",
        name: "Key Authors & Works",
        children: [
          { id: "shakespeare", name: "Shakespeare" },
          { id: "austen", name: "Austen" },
          { id: "tolstoy", name: "Tolstoy" },
          { id: "achebe", name: "Achebe" },
          { id: "borges", name: "Borges" },
          { id: "morrison", name: "Morrison" }
        ]
      }
    ]
  },
  {
    id: "history",
    name: "History",
    children: [
      {
        id: "ancient",
        name: "Ancient",
        description: "Mesopotamia, Egypt, Greece, Rome, Persia"
      },
      {
        id: "medieval",
        name: "Medieval",
        description: "Byzantine, Carolingian, Islamic Golden Age, Crusades"
      },
      {
        id: "early-modern",
        name: "Early Modern",
        description: "Renaissance, Reformation, Ottoman Empire, Age of Exploration"
      },
      {
        id: "modern",
        name: "Modern",
        description: "Enlightenment, French Revolution, 19th-Century Europe, World Wars, Cold War"
      },
      {
        id: "regional-histories",
        name: "Regional Histories",
        children: [
          { id: "european", name: "European" },
          { id: "asian", name: "Asian" },
          { id: "african", name: "African" },
          { id: "middle-eastern", name: "Middle Eastern" },
          { id: "americas", name: "Americas (North, Latin)" },
          { id: "oceanian", name: "Oceanian" }
        ]
      },
      {
        id: "us-history",
        name: "U.S. History",
        children: [
          { id: "colonial-revolutionary", name: "Colonial & Revolutionary" },
          { id: "civil-war-reconstruction", name: "Civil War & Reconstruction" },
          { id: "gilded-progressive", name: "Gilded Age & Progressive Era" },
          { id: "world-wars", name: "WWI & WWII" },
          { id: "civil-rights", name: "Civil Rights Movement" },
          { id: "late-20th-21st", name: "Late 20th / 21st Century" }
        ]
      }
    ]
  },
  {
    id: "science-mathematics",
    name: "Science & Mathematics",
    children: [
      {
        id: "biology",
        name: "Biology",
        children: [
          { id: "cell-molecular", name: "Cell & Molecular" },
          { id: "genetics-evolution", name: "Genetics & Evolution" },
          { id: "ecology-conservation", name: "Ecology & Conservation" },
          { id: "botany-zoology", name: "Botany & Zoology" },
          { id: "physiology-anatomy", name: "Physiology & Anatomy" }
        ]
      },
      {
        id: "chemistry",
        name: "Chemistry",
        children: [
          { id: "organic", name: "Organic" },
          { id: "inorganic", name: "Inorganic" },
          { id: "physical", name: "Physical" },
          { id: "analytical", name: "Analytical" },
          { id: "biochemistry", name: "Biochemistry" }
        ]
      },
      {
        id: "physics",
        name: "Physics",
        children: [
          { id: "mechanics", name: "Mechanics" },
          { id: "electromagnetism", name: "Electromagnetism" },
          { id: "thermodynamics", name: "Thermodynamics & Statistical" },
          { id: "quantum-mechanics", name: "Quantum Mechanics" },
          { id: "relativity", name: "Relativity" },
          { id: "particle-astrophysics", name: "Particle & Astrophysics" }
        ]
      },
      {
        id: "earth-space",
        name: "Earth & Space",
        children: [
          { id: "geology-paleontology", name: "Geology & Paleontology" },
          { id: "meteorology-climatology", name: "Meteorology & Climatology" },
          { id: "oceanography", name: "Oceanography" },
          { id: "astronomy-cosmology", name: "Astronomy & Cosmology" }
        ]
      },
      {
        id: "mathematics",
        name: "Mathematics",
        children: [
          { id: "algebra-number-theory", name: "Algebra & Number Theory" },
          { id: "geometry-topology", name: "Geometry & Topology" },
          { id: "calculus-analysis", name: "Calculus & Analysis" },
          { id: "probability-statistics", name: "Probability & Statistics" },
          { id: "combinatorics", name: "Combinatorics" }
        ]
      },
      {
        id: "computer-science",
        name: "Computer Science",
        children: [
          { id: "algorithms-data-structures", name: "Algorithms & Data Structures" },
          { id: "theory-computation", name: "Theory of Computation" },
          { id: "ai-machine-learning", name: "Artificial Intelligence & Machine Learning" },
          { id: "cryptography", name: "Cryptography" },
          { id: "systems-networks", name: "Systems & Networks" },
          { id: "programming-languages", name: "Programming Languages" }
        ]
      }
    ]
  },
  {
    id: "social-sciences",
    name: "Social Sciences",
    children: [
      {
        id: "economics",
        name: "Economics",
        children: [
          { id: "microeconomics", name: "Microeconomics" },
          { id: "macroeconomics", name: "Macroeconomics" },
          { id: "international-trade", name: "International Trade" },
          { id: "behavioral-economics", name: "Behavioral Economics" },
          { id: "economic-history", name: "Economic History" }
        ]
      },
      {
        id: "political-science",
        name: "Political Science",
        children: [
          { id: "political-theory", name: "Political Theory" },
          { id: "comparative-politics", name: "Comparative Politics" },
          { id: "international-relations", name: "International Relations" },
          { id: "public-policy", name: "Public Policy" }
        ]
      },
      {
        id: "anthropology",
        name: "Anthropology",
        children: [
          { id: "cultural", name: "Cultural" },
          { id: "physical", name: "Physical" },
          { id: "archaeology", name: "Archaeology" },
          { id: "linguistic", name: "Linguistic" }
        ]
      },
      {
        id: "sociology",
        name: "Sociology",
        children: [
          { id: "social-theory", name: "Social Theory" },
          { id: "institutions", name: "Institutions (Family, Religion, Education)" },
          { id: "demography", name: "Demography" }
        ]
      },
      {
        id: "psychology",
        name: "Psychology",
        children: [
          { id: "cognitive", name: "Cognitive" },
          { id: "developmental", name: "Developmental" },
          { id: "clinical", name: "Clinical" },
          { id: "social", name: "Social" },
          { id: "neuroscience", name: "Neuroscience" }
        ]
      }
    ]
  },
  {
    id: "geography",
    name: "Geography",
    children: [
      {
        id: "physical-geography",
        name: "Physical Geography",
        children: [
          { id: "landforms", name: "Landforms" },
          { id: "climate-zones", name: "Climate Zones" },
          { id: "biomes", name: "Biomes" },
          { id: "hydrology", name: "Hydrology" }
        ]
      },
      {
        id: "human-geography",
        name: "Human Geography",
        children: [
          { id: "population-urban", name: "Population & Urban" },
          { id: "cultural-economic", name: "Cultural & Economic" },
          { id: "political-boundaries", name: "Political Boundaries" },
          { id: "cartography-gis", name: "Cartography & GIS" }
        ]
      },
      {
        id: "regional",
        name: "Regional",
        children: [
          { id: "africa", name: "Africa" },
          { id: "asia", name: "Asia" },
          { id: "europe", name: "Europe" },
          { id: "north-america", name: "North America" },
          { id: "south-america", name: "South America" },
          { id: "oceania", name: "Oceania" },
          { id: "antarctica", name: "Antarctica" }
        ]
      },
      { id: "countries-capitals", name: "Countries & Capitals" }
    ]
  },
  {
    id: "religion-mythology",
    name: "Religion & Mythology",
    children: [
      {
        id: "world-religions",
        name: "World Religions",
        children: [
          { id: "hinduism", name: "Hinduism" },
          { id: "buddhism", name: "Buddhism" },
          { id: "judaism", name: "Judaism" },
          { id: "christianity", name: "Christianity" },
          { id: "islam", name: "Islam" },
          { id: "sikhism", name: "Sikhism" },
          { id: "taoism-confucianism", name: "Taoism / Confucianism" }
        ]
      },
      {
        id: "mythological-traditions",
        name: "Mythological Traditions",
        children: [
          { id: "greek-roman", name: "Greek & Roman" },
          { id: "norse", name: "Norse" },
          { id: "egyptian", name: "Egyptian" },
          { id: "celtic", name: "Celtic" },
          { id: "mesoamerican", name: "Mesoamerican" },
          { id: "hindu", name: "Hindu" }
        ]
      },
      {
        id: "sacred-texts",
        name: "Sacred Texts & Figures",
        description: "Vedas, Bible, Quran, Tripitaka, Torah, etc."
      }
    ]
  },
  {
    id: "philosophy",
    name: "Philosophy",
    children: [
      { id: "ancient", name: "Ancient (Pre-Socratic, Socratic, Hellenistic)" },
      { id: "medieval", name: "Medieval (Scholasticism)" },
      { id: "modern", name: "Modern (Rationalism, Empiricism, Idealism)" },
      { id: "contemporary", name: "Contemporary (Analytic, Continental)" },
      {
        id: "branches",
        name: "Branches",
        children: [
          { id: "ethics", name: "Ethics" },
          { id: "logic", name: "Logic" },
          { id: "metaphysics", name: "Metaphysics" },
          { id: "epistemology", name: "Epistemology" },
          { id: "aesthetics", name: "Aesthetics" },
          { id: "political-philosophy", name: "Political Philosophy" }
        ]
      }
    ]
  },
  {
    id: "popular-culture",
    name: "Popular Culture",
    children: [
      {
        id: "film-television",
        name: "Film & Television",
        description: "Directors, Actors, Genres, Awards, History"
      },
      {
        id: "music-pop-icons",
        name: "Music & Pop Icons",
        description: "Artists, Albums, Awards"
      },
      {
        id: "sports",
        name: "Sports",
        children: [
          { id: "team-sports", name: "Team Sports (Football, Baseball, Soccer)" },
          { id: "individual-sports", name: "Individual Sports (Tennis, Track, Martial Arts)" },
          { id: "olympics", name: "Olympics" },
          { id: "records-athletes", name: "Records & Athletes" }
        ]
      },
      {
        id: "video-games",
        name: "Video Games",
        description: "Consoles & Franchises, Developers & Esports"
      },
      {
        id: "comics-graphic-novels",
        name: "Comics & Graphic Novels",
        description: "Superheroes, Manga, Indie"
      },
      {
        id: "internet-culture",
        name: "Internet Culture",
        description: "Memes, Viral Trends, Platforms"
      }
    ]
  },
  {
    id: "language-linguistics",
    name: "Language & Linguistics",
    children: [
      { id: "language-families", name: "Language Families" },
      { id: "phonetics-phonology", name: "Phonetics & Phonology" },
      { id: "morphology-syntax", name: "Morphology & Syntax" },
      { id: "semantics-pragmatics", name: "Semantics & Pragmatics" },
      { id: "historical-linguistics", name: "Historical Linguistics" },
      { id: "scripts-writing", name: "Scripts & Writing Systems" }
    ]
  },
  {
    id: "miscellaneous",
    name: "Miscellaneous & Formats",
    children: [
      { id: "riddles-puzzles", name: "Riddles & Puzzles" },
      { id: "wordplay", name: "Wordplay (Anagrams, Palindromes, Puns)" },
      { id: "logic-games", name: "Logic Games" },
      {
        id: "quiz-bowl-formats",
        name: "Quiz-bowl Formats",
        children: [
          { id: "tossup-questions", name: "Tossup Questions" },
          { id: "bonus-structures", name: "Bonus (Part 1/2/3) Structures" }
        ]
      }
    ]
  }
]