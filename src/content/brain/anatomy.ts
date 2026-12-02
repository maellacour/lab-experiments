import type { Reviewable } from "../types";

// Copy and colours for the anatomy mode of /brain. Every text is a draft for
// Maël to review. Region keys must match the label keys in
// public/data/brain/manifest.json.
//
// Colours: Okabe-Ito, a palette designed to stay distinguishable with the
// common forms of colour blindness. For the networks they follow Yeo's usual
// colours as closely as that palette allows, so researchers recognise them.

export type AtlasId = "lobes" | "yeo7";

export type Region = Reviewable & {
  key: string;
  name: string;
  color: string;
  summary: string;
  examples: string[];
};

export type AnatomyLayer = Reviewable & {
  id: AtlasId;
  label: string;
  intro: string;
  source: string;
  regions: Region[];
};

export const brainIntro = {
  reviewed: false,
  eyebrow: "Experiment",
  title: "Your brain, every day",
  description:
    "Pick an everyday activity and see where brain imaging studies report activity. Drag to turn the brain, scroll or pinch to zoom.",
  anatomyHint: "Hover or pick an area",
  showPanel: "Show details",
  hidePanel: "Hide details",
  ogSubtitle:
    "A 3D brain showing where thousands of studies report activity for everyday tasks.",
  fallbackAlt:
    "The left side of the brain, with the hearing areas highlighted for listening to music.",
  fallback:
    "Your browser cannot show the 3D brain, so here is a picture of the music map. Everything in the panel still works.",
};

export const lobes: AnatomyLayer = {
  reviewed: false,
  id: "lobes",
  label: "Lobes",
  intro:
    "The outer layer of the brain, the cortex, is usually split into four lobes. Two more areas are often added: the insula, folded deep inside, and the cingulate cortex, on the inner side. The borders between them are conventions, not sharp lines.",
  source:
    "Lobes grouped from the Destrieux atlas (Destrieux et al., 2010) on the FreeSurfer average brain.",
  regions: [
    {
      reviewed: false,
      key: "frontal",
      name: "Frontal lobe",
      color: "#E69F00",
      summary:
        "Planning, decisions and voluntary movement. Its back edge holds the primary motor cortex, and its front part helps you keep a goal in mind and adjust what you do.",
      examples: ["Planning your day", "Holding back a reply you might regret"],
    },
    {
      reviewed: false,
      key: "parietal",
      name: "Parietal lobe",
      color: "#56B4E9",
      summary:
        "Touch and body sense, and working out where things are around you. It helps guide your hand toward what you want to reach.",
      examples: [
        "Feeling the texture of a fabric",
        "Grabbing a cup without looking at your hand",
      ],
    },
    {
      reviewed: false,
      key: "temporal",
      name: "Temporal lobe",
      color: "#009E73",
      summary:
        "Hearing, understanding language and recognising objects and faces. Its inner side is closely tied to forming new memories.",
      examples: [
        "Recognising a friend's voice",
        "Remembering where you parked",
      ],
    },
    {
      reviewed: false,
      key: "occipital",
      name: "Occipital lobe",
      color: "#CC79A7",
      summary:
        "Vision. It is the first stop in the cortex for what your eyes see, and it analyses edges, colours and motion.",
      examples: [
        "Reading these words",
        "Noticing something move at the edge of your vision",
      ],
    },
    {
      reviewed: false,
      key: "insula",
      name: "Insula",
      color: "#F0E442",
      summary:
        "Hidden inside the deep fold between the frontal and temporal lobes. It tracks signals from inside the body, like heartbeat, hunger or pain, and takes part in emotions.",
      examples: ["Feeling your heart race", "Disgust at a bad smell"],
    },
    {
      reviewed: false,
      key: "cingulate",
      name: "Cingulate cortex",
      color: "#0072B2",
      summary:
        "A band on the inner side of each hemisphere, curving around the fibres that link the two halves. It is involved in emotion, pain, attention and noticing mistakes.",
      examples: [
        "Realising you just made a typo",
        "The unpleasant side of pain",
      ],
    },
  ],
};

export const networks: AnatomyLayer = {
  reviewed: false,
  id: "yeo7",
  label: "Networks",
  intro:
    "Seven large networks found in resting brain scans of 1,000 people. Areas in the same network tend to rise and fall in activity together, even when nothing is asked of them. A network spreads across several lobes.",
  source: "Yeo et al., 2011, 7-network parcellation.",
  regions: [
    {
      reviewed: false,
      key: "visual",
      name: "Visual network",
      color: "#CC79A7",
      summary:
        "Areas at the back of the brain that process what you see, from simple edges to whole scenes.",
      examples: ["Watching a film", "Spotting a friend in a crowd"],
    },
    {
      reviewed: false,
      key: "somatomotor",
      name: "Somatomotor network",
      color: "#56B4E9",
      summary:
        "A strip running from ear to ear over the top of the head. It controls movement and processes touch, with each body part mapped to its own patch. In this parcellation it also includes the hearing areas on the upper temporal lobe.",
      examples: ["Typing a message", "Feeling a tap on your shoulder"],
    },
    {
      reviewed: false,
      key: "dorsal-attention",
      name: "Dorsal attention network",
      color: "#009E73",
      summary:
        "Directs attention on purpose, toward a place or an object you choose, and keeps it there.",
      examples: ["Looking for your keys", "Following the ball during a match"],
    },
    {
      reviewed: false,
      key: "ventral-attention",
      name: "Ventral attention network",
      color: "#0072B2",
      summary:
        "Reacts to unexpected or important events and pulls your attention toward them. It overlaps with what is often called the salience network.",
      examples: [
        "Turning when someone calls your name",
        "Noticing a smell of smoke",
      ],
    },
    {
      reviewed: false,
      key: "limbic",
      name: "Limbic network",
      color: "#F0E442",
      summary:
        "The underside of the frontal lobe and the tip of the temporal lobe, areas linked to value, smell and emotion. The fMRI signal is weaker there, so this network is the least well defined of the seven.",
      examples: ["Enjoying a familiar smell", "Choosing between two desserts"],
    },
    {
      reviewed: false,
      key: "frontoparietal",
      name: "Frontoparietal control network",
      color: "#E69F00",
      summary:
        "Flexible control: holding information in mind, following rules and switching strategy when something changes.",
      examples: [
        "Doing mental arithmetic",
        "Following a new recipe step by step",
      ],
    },
    {
      reviewed: false,
      key: "default",
      name: "Default mode network",
      color: "#D55E00",
      summary:
        "Most active when you are not focused on the outside world: daydreaming, remembering your past, imagining the future or thinking about other people.",
      examples: [
        "Mind-wandering in the shower",
        "Imagining how a friend will react",
      ],
    },
  ],
};

export const anatomyLayers = [lobes, networks] as const;
