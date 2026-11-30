export const artworkOrder = ["desk", "pond", "plateau", "grove", "snow"] as const;
export const openingArtwork = artworkOrder[0];
export type ArtworkId = (typeof artworkOrder)[number];
export type ScenicId = Exclude<ArtworkId, "desk">;

type Scene = {
  title: string;
  description: string;
  image: string;
  creator: string;
  source: string;
  license?: { name: string; url: string };
  additionalCredits?: { creator: string; source: string }[];
};

export const openingScene: Scene = {
  title: "Cosmic Cliffs",
  description: "Colored ASCII characters depict stars above the copper dust ridges of the Carina Nebula, based on a James Webb Space Telescope image.",
  image: "/artwork/cosmic-cliffs-ascii.webp",
  creator: "NASA, ESA, CSA, and STScI",
  source: "https://esawebb.org/images/weic2205a/",
};

export const lightOpeningScene: Scene = {
  title: "Sossusvlei Dunes",
  description: "Golden dunes and blue, cloud-streaked skies in Namibia, rendered in colored ASCII on warm paper.",
  image: "/artwork/sossusvlei-dunes.jpg",
  creator: "Olga Ernst & Hp.Baumeler",
  source: "https://commons.wikimedia.org/wiki/File:Landscape_Sossusvlei,_Namibia.jpg",
  license: { name: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" },
};

export const scenicArtworks: Record<ScenicId, Scene> = {
  pond: {
    title: "Koi Pond",
    description: "Looking straight down through sunlit blue water, red, white, and golden koi swim between clusters of green lily pads.",
    image: "/artwork/koi-pond.webp",
    creator: "Hideyoshi isai",
    source: "https://www.pexels.com/video/vibrant-koi-fish-swimming-in-a-clear-pond-31421042/",
    additionalCredits: [
      { creator: "Jonathan Borba", source: "https://www.pexels.com/photo/green-leaves-of-water-plants-on-the-water-surface-14561610/" },
      { creator: "Megan Durkin", source: "https://www.pexels.com/photo/stones-under-shallow-water-24446616/" },
    ],
  },
  plateau: {
    title: "Poppy Meadow",
    description: "Foreground poppies sway beneath a tree-lined ridge across an open meadow.",
    image: "/artwork/poppy-hills-poster.webp",
    creator: "Gülsüm Şener",
    source: "https://www.pexels.com/photo/a-rural-field-with-poppies-17662755/",
    additionalCredits: [{ creator: "Liana Mikah", source: "https://www.pexels.com/photo/flowers-on-meadow-17206891/" }],
  },
  grove: {
    title: "Firefly Grove",
    description: "Fireflies drift above a narrow creek between mossy banks and conifer trunks.",
    image: "/artwork/moss-creek-poster.webp",
    creator: "Nguyen Ngoc Tien",
    source: "https://www.pexels.com/photo/serene-forest-stream-in-lush-greenery-33901108/",
  },
  snow: {
    title: "Alpine Drift",
    description: "Light snow drifts across a clearing where dark pines rise against mist-covered mountain peaks.",
    image: "/artwork/misty-winter-pines.webp",
    creator: "Jason Mavrommatis",
    source: "https://unsplash.com/photos/pine-forest-covered-by-snow-and-mist-mRscGpKGRQc",
  },
};
