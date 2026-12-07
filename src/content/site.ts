// Site-wide copy shown in the city's content panels.

export const site = {
  name: "Cantaloupe Bob",
  tagline: "Rich or poor, it's nice to have money ...",
  intro:
    "Software engineer focused on blockchain. This is a space for things that I like, and whatever else.",
  workNote:
    "As this site reflects personal likes & interests, I'm excluding specifics about my professional experience. Message me if you want to know more",
  openSourceNote: "I've been meaning to contribute to more open source projects",
  stuffNote: "Things I've made fueled by boredom",
};

export interface OpenSourceItem {
  title: string;
  href: string;
  description: string;
}

export const openSourceItems: OpenSourceItem[] = [
  {
    title: "Hyperliquid Python SDK",
    href: "https://github.com/hyperliquid-dex/hyperliquid-python-sdk/pull/186",
    description:
      "Added the ability to run examples from encrypted keystores. Needed this for my local workflow and thought it was worth pushing",
  },
];
