export type ClaimStatus = "agreed" | "disputed" | "unknown";

export interface WitnessPerspective {
  id: string;
  witnessName: string;
  witnessRole: string;
  submittedAt: string;
  reliabilityTag: string;
  summary: string;
  excerpt: string;
  highlightedClaim: string;
  fullTranscript: string;
  sourceRef: string;
}

export interface TimelineNode {
  id: string;
  timestamp: string;
  title: string;
  status: ClaimStatus;
  consensusNote: string;
  branches: {
    perspectiveId: string;
    label: string;
    detail: string;
    sourceRef: string;
  }[];
}

export interface EvidenceArtifact {
  id: string;
  title: string;
  type: "Photograph" | "Document" | "Transcript" | "Telemetry";
  sourceRef: string;
  timestamp: string;
  observation: string;
  linkedClaimStatus: ClaimStatus;
  previewText: string;
  image?: string;
}

export interface MemoryEcho {
  id: string;
  speaker: string;
  role: string;
  durationSec: number;
  recordedAt: string;
  sourceRef: string;
  waveform: number[];
  markers: {
    timeSec: number;
    label: string;
    quote: string;
    status: ClaimStatus;
  }[];
}

export interface GraphClaimNode {
  id: string;
  kind: "source" | "claim";
  status?: ClaimStatus;
  title: string;
  subtitle: string;
  sourceRef: string;
  x: number;
  y: number;
}

export interface GraphClaimEdge {
  id: string;
  source: string;
  target: string;
  relation: "supports" | "contradicts" | "unresolved";
  label: string;
}

export interface Exhibition {
  slug: string;
  archiveCode: string;
  title: string;
  subtitle: string;
  eventDate: string;
  location: string;
  category: "Performance" | "Transit" | "Athletics" | "Architecture" | "Maritime";
  featured: boolean;
  isDemo: true;
  image: string;
  divergenceScore: number;
  witnessCount: number;
  evidenceCount: number;
  description: string;
  curatorialNote: string;
  perspectives: WitnessPerspective[];
  timeline: TimelineNode[];
  evidence: EvidenceArtifact[];
  echoes: MemoryEcho[];
  graph: {
    nodes: GraphClaimNode[];
    edges: GraphClaimEdge[];
  };
  visitorInterpretations: {
    id: string;
    label: string;
    summary: string;
    sharePercent: number;
  }[];
}

export const EXHIBITIONS: Exhibition[] = [
  {
    slug: "the-last-encore",
    archiveCode: "01",
    title: "The Last Encore",
    subtitle: "An interrupted final cadenza and forty-seven incompatible endings.",
    eventDate: "14 OCT 2024 · 22:14",
    location: "Conservatory Hall B, Vienna",
    category: "Performance",
    featured: true,
    isDemo: true,
    image: "/images/exhibitions/the-last-encore.jpg",
    divergenceScore: 84,
    witnessCount: 47,
    evidenceCount: 19,
    description:
      "During pianist Julian Vance's unannounced second encore, the hall lights dropped three bars before the final chord. Stagehands remember a calm bow and a closed piano lid; front-row guests insist the bench was empty while the strings still hummed.",
    curatorialNote:
      "Sample story · Both stage-left and front-row recollections are kept side by side without choosing one over the other.",
    perspectives: [
      {
        id: "enc-a",
        witnessName: "Clara Lindqvist",
        witnessRole: "Stage Technician · Wing Left",
        submittedAt: "2024-10-15T01:40:00Z",
        reliabilityTag: "6m from piano",
        summary:
          "Vance stopped playing deliberately, lowered the lid slowly, and walked past the velvet curtain before the lights went out.",
        excerpt:
          "He didn't vanish mid-note. He stood at bar 41, nodded once to the lighting desk, and walked past my headset rack at 22:14.",
        highlightedClaim:
          "stood at bar 41, nodded once to the lighting desk, and walked past my headset rack",
        fullTranscript:
          "At 22:12 Julian began the unscheduled prelude. Everyone on comms knew the hall curfew was 22:15. At bar 41 he lifted both hands cleanly, eased the fallboard shut so it wouldn't slam, and bowed toward the balcony before the dimmer rack tripped. I stepped aside as he walked down the stage-left stairs carrying his coat.",
        sourceRef: "Stage Crew Log · Note 01",
      },
      {
        id: "enc-b",
        witnessName: "Marcus Thorne",
        witnessRole: "Cellist · Row C Guest",
        submittedAt: "2024-10-15T09:12:00Z",
        reliabilityTag: "9m in auditorium",
        summary:
          "The stage spot snapped off during a loud, held chord; when the amber emergency strips came on, the piano sat open and empty.",
        excerpt:
          "The chord was still ringing inside the strings when the amber work lights flickered on—yet the bench was pushed back and nobody was on stage.",
        highlightedClaim:
          "chord was still ringing inside the strings when the amber work lights flickered on—yet the bench was pushed back",
        fullTranscript:
          "Nobody in row C saw him stand. The pedal was down on an unresolved D-minor ninth, loud enough to vibrate the floorboards. Then the tungsten spot snapped out—no fade, just dead black for maybe ten seconds. When the aisle LEDs came up, the fallboard was wide open, sheet music had slid off the desk, and both wing curtains were still.",
        sourceRef: "Row C Voice Memo · Ticket #C14",
      },
    ],
    timeline: [
      {
        id: "tl-1",
        timestamp: "22:08:10",
        title: "Unlisted Second Encore Begins",
        status: "agreed",
        consensusNote:
          "All 47 accounts and hall lobby timestamps confirm Vance returned alone after three curtain calls.",
        branches: [
          {
            perspectiveId: "enc-a",
            label: "Stage Crew Consensus",
            detail: "Stage manager signaled a 4-minute curfew window via wing monitor.",
            sourceRef: "SRC-001-A",
          },
          {
            perspectiveId: "enc-b",
            label: "Audience Consensus",
            detail: "House murmured as Vance adjusted the bench without speaking.",
            sourceRef: "SRC-001-B",
          },
        ],
      },
      {
        id: "tl-2",
        timestamp: "22:14:02",
        title: "The Final Measure & Lighting Drop",
        status: "disputed",
        consensusNote:
          "Irreconcilable divergence on whether the music ended before or during the blackout.",
        branches: [
          {
            perspectiveId: "enc-a",
            label: "Clara Lindqvist (Wing Left)",
            detail: "Deliberate stop at bar 41; fallboard closed quietly; calm exit down stage-left.",
            sourceRef: "SRC-001-A",
          },
          {
            perspectiveId: "enc-b",
            label: "Marcus Thorne (Row C)",
            detail: "Sustained chord cut by sudden blackout; bench left vacant while strings still resonated.",
            sourceRef: "SRC-001-B",
          },
        ],
      },
      {
        id: "tl-3",
        timestamp: "22:14:19",
        title: "11-Second House Circuit Reset",
        status: "unknown",
        consensusNote:
          "Building breaker telemetry shows a voltage drop, but no camera recorded the stage floor during reset.",
        branches: [
          {
            perspectiveId: "enc-a",
            label: "Backstage Corridor",
            detail: "Two ushers report hearing stairwell doors click, identity unverified.",
            sourceRef: "SRC-001-C",
          },
        ],
      },
    ],
    evidence: [
      {
        id: "ev-1",
        title: "Stage Floor Photograph (22:16 CET)",
        type: "Photograph",
        sourceRef: "EV-001-IMG",
        timestamp: "22:16:04",
        observation:
          "Fallboard appears open in the post-reset frame, contradicting wing testimony that it was latched, though lens angle leaves latch pin obscured.",
        linkedClaimStatus: "disputed",
        previewText: "35mm frame captured from Balcony Box 2 two minutes after circuit restoration.",
        image: "/images/exhibitions/the-last-encore.jpg",
      },
      {
        id: "ev-2",
        title: "Dimmer Rack Load Telemetry",
        type: "Telemetry",
        sourceRef: "EV-001-LOG",
        timestamp: "22:14:03",
        observation:
          "Circuit B-04 dropped 4.2kW instantaneously rather than via fader curve, supporting sudden electrical interruption.",
        linkedClaimStatus: "agreed",
        previewText: "SUB-PANEL B04 // LOAD 4.2KW -> 0.0KW AT 22:14:03.418 // MANUAL OVERRIDE: FALSE",
      },
      {
        id: "ev-3",
        title: "Annotated Score Sheet (Page 4)",
        type: "Document",
        sourceRef: "EV-001-DOC",
        timestamp: "22:17:30",
        observation:
          "Pencil bracket stops cleanly at bar 41, matching Clara Lindqvist's recollection of a pre-planned cutoff.",
        linkedClaimStatus: "disputed",
        previewText: "Handwritten marginalia in graphite: 'Stop @ 41 if curfew red — do not resolve.'",
      },
    ],
    echoes: [
      {
        id: "echo-1",
        speaker: "Marcus Thorne",
        role: "Row C Witness · Voice Memo",
        durationSec: 42,
        recordedAt: "22:29 CET",
        sourceRef: "AUD-001-M",
        waveform: [18, 24, 42, 68, 52, 34, 76, 88, 61, 45, 29, 64, 82, 55, 38, 22, 47, 73, 60, 41, 25, 58, 79, 49, 32, 19, 44, 66, 51, 28, 20, 35],
        markers: [
          {
            timeSec: 8,
            label: "Sustained Chord",
            quote: "You could still hear the low D vibrating through the seat frame...",
            status: "disputed",
          },
          {
            timeSec: 23,
            label: "Emergency Lamps",
            quote: "...and when the amber strips came back, the bench was angled sideways.",
            status: "agreed",
          },
          {
            timeSec: 34,
            label: "Curtain Motion",
            quote: "Neither velvet curtain moved—not a draft, nothing.",
            status: "disputed",
          },
        ],
      },
    ],
    graph: {
      nodes: [
        { id: "src-a", kind: "source", title: "Clara Lindqvist", subtitle: "Wing Left · SRC-001-A", sourceRef: "SRC-001-A", x: 20, y: 20 },
        { id: "src-b", kind: "source", title: "Marcus Thorne", subtitle: "Row C · SRC-001-B", sourceRef: "SRC-001-B", x: 20, y: 195 },
        { id: "src-log", kind: "source", title: "Dimmer Telemetry", subtitle: "Panel B04 · EV-001-LOG", sourceRef: "EV-001-LOG", x: 20, y: 375 },
        { id: "clm-1", kind: "claim", status: "agreed", title: "Encore began at 22:08", subtitle: "Confirmed across all witnesses", sourceRef: "SRC-001-A, SRC-001-B", x: 430, y: 10 },
        { id: "clm-2", kind: "claim", status: "disputed", title: "Performance ended deliberately at bar 41", subtitle: "Wing vs. Auditorium conflict", sourceRef: "SRC-001-A vs SRC-001-B", x: 430, y: 180 },
        { id: "clm-3", kind: "claim", status: "disputed", title: "Fallboard remained open during blackout", subtitle: "Photo & Row C vs. Stage Tech", sourceRef: "EV-001-IMG vs SRC-001-A", x: 430, y: 355 },
        { id: "clm-4", kind: "claim", status: "unknown", title: "Exit route during 11s blackout", subtitle: "No direct visual coverage", sourceRef: "SRC-001-C", x: 820, y: 185 },
      ],
      edges: [
        { id: "e1", source: "src-a", target: "clm-1", relation: "supports", label: "Confirms" },
        { id: "e2", source: "src-b", target: "clm-1", relation: "supports", label: "Confirms" },
        { id: "e3", source: "src-a", target: "clm-2", relation: "supports", label: "Observed stop" },
        { id: "e4", source: "src-b", target: "clm-2", relation: "contradicts", label: "Contradicts" },
        { id: "e5", source: "src-log", target: "clm-3", relation: "supports", label: "Instant trip" },
        { id: "e6", source: "src-a", target: "clm-3", relation: "contradicts", label: "Closed lid" },
        { id: "e7", source: "clm-2", target: "clm-4", relation: "unresolved", label: "Leaves gap" },
      ],
    },
    visitorInterpretations: [
      {
        id: "vi-1",
        label: "Acoustic Illusion & Rapid Exit",
        summary: "Vance exited in the 3-second pre-blackout darkness while the sustain pedal prolonged perceived presence.",
        sharePercent: 46,
      },
      {
        id: "vi-2",
        label: "Staged Curatorial Disappearance",
        summary: "Stage telemetry and annotated score indicate a rehearsed abrupt cutoff obscured by emergency lighting.",
        sharePercent: 34,
      },
      {
        id: "vi-3",
        label: "Irreconcilable Memory Artifacts",
        summary: "Auditorium acoustic shock distorted temporal ordering across observers.",
        sharePercent: 20,
      },
    ],
  },
  {
    slug: "platform-at-midnight",
    archiveCode: "02",
    title: "Platform at Midnight",
    subtitle: "An express train that halted for eighteen seconds—or passed straight through.",
    eventDate: "03 NOV 2024 · 00:02",
    location: "Central Interchange, Track 04",
    category: "Transit",
    featured: true,
    isDemo: true,
    image: "/images/exhibitions/platform-at-midnight.jpg",
    divergenceScore: 78,
    witnessCount: 23,
    evidenceCount: 14,
    description:
      "Three late-night riders and two station workers hold stamped platform tickets from the same minute. Half remember the 00:02 express slowing to a dead stop with locked doors; the rest describe it rushing straight through without braking.",
    curatorialNote:
      "Sample story · Keeps riders' kinetic memories alongside station signal logs showing overlapping track pulses.",
    perspectives: [
      {
        id: "plt-a",
        witnessName: "Henrik Solberg",
        witnessRole: "Night Signalman · Control Booth",
        submittedAt: "2024-11-03T02:15:00Z",
        reliabilityTag: "Booth above Track 04",
        summary:
          "Express 04-N was routed non-stop through Track 04; no door-release interlock ever fired.",
        excerpt:
          "It never stopped. It cleared the south points at 38 km/h and hit the northern tunnel portal four seconds later.",
        highlightedClaim: "cleared the south points at 38 km/h and hit the northern tunnel portal",
        fullTranscript:
          "Express 04-N isn't scheduled to board after 23:45. On my panel the Track 04 block stayed occupied for eleven seconds total. If a train stops and locks brakes, the platform relay chimes—no chime logged all night.",
        sourceRef: "Signal Desk Ledger · Night Shift",
      },
      {
        id: "plt-b",
        witnessName: "Nadia Benali",
        witnessRole: "Commuter · Column B3",
        submittedAt: "2024-11-03T08:50:00Z",
        reliabilityTag: "2m from track edge",
        summary:
          "The silver carriage stopped squarely beside Column B3 with dim cabin lights and motionless passengers behind tinted glass.",
        excerpt:
          "I stepped up to the yellow line because the brakes hissed right beside me. The doors stayed shut for eighteen seconds before it pulled away.",
        highlightedClaim: "doors stayed shut for eighteen seconds before it pulled away",
        fullTranscript:
          "My umbrella dripped onto the wet concrete while I counted the seconds waiting for the green door ring. Nobody inside looked toward the platform. Then the compressor coughed and it accelerated silently into the north tunnel.",
        sourceRef: "Turnstile Receipt #4419 & Memo",
      },
    ],
    timeline: [
      {
        id: "ptl-1",
        timestamp: "00:01:44",
        title: "Approach Horn Echoes in North Cut",
        status: "agreed",
        consensusNote: "Both station logs and platform witnesses note an unusually low dual-tone horn.",
        branches: [
          {
            perspectiveId: "plt-a",
            label: "Signal Booth",
            detail: "Track circuit 4A tripped on schedule.",
            sourceRef: "SRC-002-A",
          },
          {
            perspectiveId: "plt-b",
            label: "Platform Level",
            detail: "Commuters stepped forward from shelter alcove.",
            sourceRef: "SRC-002-B",
          },
        ],
      },
      {
        id: "ptl-2",
        timestamp: "00:02:03",
        title: "Platform Dwell vs. Continuous Pass",
        status: "disputed",
        consensusNote: "Booth telemetry records 11s continuous transit; 14 commuters report an 18s dead stop.",
        branches: [
          {
            perspectiveId: "plt-a",
            label: "Henrik Solberg",
            detail: "No brake interlock; continuous 38 km/h passage.",
            sourceRef: "SRC-002-A",
          },
          {
            perspectiveId: "plt-b",
            label: "Nadia Benali",
            detail: "Full halt beside Column B3; doors remained locked.",
            sourceRef: "SRC-002-B",
          },
        ],
      },
      {
        id: "ptl-3",
        timestamp: "00:02:29",
        title: "Red Tail Lamps Vanish in Mist",
        status: "agreed",
        consensusNote: "Final disappearance into the north tunnel confirmed by all contributors.",
        branches: [
          {
            perspectiveId: "plt-b",
            label: "Platform Photograph",
            detail: "Long-exposure phone frame captures dual red streaks on wet rails.",
            sourceRef: "EV-002-IMG",
          },
        ],
      },
    ],
    evidence: [
      {
        id: "pev-1",
        title: "Track 04 Mist Exposure",
        type: "Photograph",
        sourceRef: "EV-002-IMG",
        timestamp: "00:02:29",
        observation:
          "Motion blur on tail lights matches slow acceleration (~12 km/h), neither full express speed nor stationary dwell.",
        linkedClaimStatus: "disputed",
        previewText: "Handheld 1.2s exposure taken from Column B3 facing north tunnel.",
        image: "/images/exhibitions/platform-at-midnight.jpg",
      },
      {
        id: "pev-2",
        title: "Turnstile Validation #4419",
        type: "Document",
        sourceRef: "EV-002-TKT",
        timestamp: "00:00:51",
        observation:
          "Confirms Nadia Benali entered Track 04 72 seconds before the incident.",
        linkedClaimStatus: "agreed",
        previewText: "ENTRY GATE 04 // TIMESTAMP 00:00:51 // FARE ZONE CENTRAL",
      },
    ],
    echoes: [
      {
        id: "pecho-1",
        speaker: "Nadia Benali",
        role: "Platform Witness · Column B3",
        durationSec: 36,
        recordedAt: "00:18 CET",
        sourceRef: "AUD-002-N",
        waveform: [14, 30, 58, 72, 40, 26, 51, 84, 66, 39, 28, 61, 77, 50, 35, 22, 48, 69, 53, 31, 45, 74, 62, 37, 24, 42, 59, 33, 21, 16],
        markers: [
          {
            timeSec: 6,
            label: "Brake Hiss",
            quote: "Air brakes released right beside Column B3—you felt the mist shift.",
            status: "disputed",
          },
          {
            timeSec: 21,
            label: "Locked Doors",
            quote: "Two of us pressed the door sensor; the ring stayed amber, never green.",
            status: "disputed",
          },
        ],
      },
    ],
    graph: {
      nodes: [
        { id: "psrc-a", kind: "source", title: "Henrik Solberg", subtitle: "Signal Booth · SRC-002-A", sourceRef: "SRC-002-A", x: 20, y: 30 },
        { id: "psrc-b", kind: "source", title: "Nadia Benali", subtitle: "Column B3 · SRC-002-B", sourceRef: "SRC-002-B", x: 20, y: 230 },
        { id: "pclm-1", kind: "claim", status: "agreed", title: "00:02 Express occupied Track 04", subtitle: "Verified by entry & booth logs", sourceRef: "SRC-002-A, SRC-002-B", x: 430, y: 20 },
        { id: "pclm-2", kind: "claim", status: "disputed", title: "Train halted for 18 seconds", subtitle: "Commuter perception vs. relay log", sourceRef: "SRC-002-B vs SRC-002-A", x: 430, y: 215 },
        { id: "pclm-3", kind: "claim", status: "unknown", title: "Possible creeping roll under 5 km/h", subtitle: "Below signal dwell threshold", sourceRef: "EV-002-IMG", x: 820, y: 185 },
      ],
      edges: [
        { id: "pe1", source: "psrc-a", target: "pclm-1", relation: "supports", label: "Confirms" },
        { id: "pe2", source: "psrc-b", target: "pclm-1", relation: "supports", label: "Confirms" },
        { id: "pe3", source: "psrc-b", target: "pclm-2", relation: "supports", label: "Counted 18s" },
        { id: "pe4", source: "psrc-a", target: "pclm-2", relation: "contradicts", label: "No dwell chime" },
        { id: "pe5", source: "pclm-2", target: "pclm-3", relation: "unresolved", label: "Hypothesis" },
      ],
    },
    visitorInterpretations: [
      {
        id: "pvi-1",
        label: "Low-Speed Signal Creep",
        summary: "Train slowed nearly to a stop without engaging full dwell interlock, creating perceptual stillness in mist.",
        sharePercent: 52,
      },
      {
        id: "pvi-2",
        label: "Unlogged Maintenance Stop",
        summary: "Relay chime failed to record a brief operational halt.",
        sharePercent: 31,
      },
      {
        id: "pvi-3",
        label: "Acoustic & Reflection Distortion",
        summary: "Wet concrete reflections magnified passing speed illusion.",
        sharePercent: 17,
      },
    ],
  },
  {
    slug: "the-missing-finish-line",
    archiveCode: "03",
    title: "The Missing Finish Line",
    subtitle: "Two runners in coastal fog and a tape no official admits untying.",
    eventDate: "21 SEP 2024 · 19:47",
    location: "Halcyon Municipal Stadium",
    category: "Athletics",
    featured: true,
    isDemo: true,
    image: "/images/exhibitions/missing-finish-line.jpg",
    divergenceScore: 91,
    witnessCount: 64,
    evidenceCount: 27,
    description:
      "When sea fog swallowed the backstretch of the 10,000m race, the final lap played out inside blinding floodlight glare. Track judges disagree on whether the finish tape was held across lane three—or torn down sixty seconds early.",
    curatorialNote:
      "Sample story · Preserves athlete, judge, and timing operator memories without forcing a single verdict.",
    perspectives: [
      {
        id: "fin-a",
        witnessName: "Soren Halvorsen",
        witnessRole: "Chief Track Referee · Gate North",
        submittedAt: "2024-09-21T21:10:00Z",
        reliabilityTag: "4m from finish apron",
        summary:
          "A wind gust snapped the left pole thirty seconds before the leaders rounded the final bend; no tape remained at the line.",
        excerpt:
          "We pulled the torn ribbon clear of lane two so nobody would trip in the fog. Both runners crossed an empty chalk line.",
        highlightedClaim: "pulled the torn ribbon clear of lane two so nobody would trip",
        fullTranscript:
          "Visibility fell below fifteen meters after 19:40. When the coastal squall hit the east stand, the portable stanchion tipped and ripped the ribbon clean across. I ordered the assistants back to the timing tent so the runners wouldn't tangle.",
        sourceRef: "Referee Incident Note · Gate North",
      },
      {
        id: "fin-b",
        witnessName: "Elena Rostova",
        witnessRole: "Bib #104 · Finalist",
        submittedAt: "2024-09-22T07:35:00Z",
        reliabilityTag: "Lane 3 · On track",
        summary:
          "A taut white ribbon brushed her collarbone three steps past the painted white mark, leaving her sure the line had moved.",
        excerpt:
          "I felt the ribbon pull across my chest after the chalk stripe—then I looked down and there wasn't a stanchion on either side.",
        highlightedClaim: "felt the ribbon pull across my chest after the chalk stripe",
        fullTranscript:
          "You don't mistake finish tape against soaked cotton. Two strides past the painted strip something thin resisted across my collarbone and snapped away into the mist. When I turned around, the track looked completely bare.",
        sourceRef: "Post-Race Debrief · Lane 3",
      },
    ],
    timeline: [
      {
        id: "ftl-1",
        timestamp: "19:41:00",
        title: "Marine Fog Enters East Bend",
        status: "agreed",
        consensusNote: "Stadium floodlights created a blinding halo across lanes 1 through 6.",
        branches: [
          {
            perspectiveId: "fin-a",
            label: "Officials Tent",
            detail: "Anemometer logged a 28-knot coastal gust.",
            sourceRef: "SRC-003-A",
          },
          {
            perspectiveId: "fin-b",
            label: "Athletes Field",
            detail: "Lead pair lost sight of pace clock at bell lap.",
            sourceRef: "SRC-003-B",
          },
        ],
      },
      {
        id: "ftl-2",
        timestamp: "19:47:14",
        title: "The Absent vs. Felt Finish Ribbon",
        status: "disputed",
        consensusNote: "Referee logs cleared apron; runner #104 insists on physical tape contact.",
        branches: [
          {
            perspectiveId: "fin-a",
            label: "Soren Halvorsen",
            detail: "Stanchion collapsed; line cleared prior to leaders' arrival.",
            sourceRef: "SRC-003-A",
          },
          {
            perspectiveId: "fin-b",
            label: "Elena Rostova",
            detail: "Tactile sensation of taut ribbon past chalk line.",
            sourceRef: "SRC-003-B",
          },
        ],
      },
    ],
    evidence: [
      {
        id: "fev-1",
        title: "East Straightaway Twilight Frame",
        type: "Photograph",
        sourceRef: "EV-003-IMG",
        timestamp: "19:48:02",
        observation:
          "No stanchions visible beside lanes 1–4; chalk finish line fades rapidly in floodlight scatter.",
        linkedClaimStatus: "agreed",
        previewText: "Press pit frame captured 48 seconds after race clock halted.",
        image: "/images/exhibitions/missing-finish-line.jpg",
      },
      {
        id: "fev-2",
        title: "Photo-Finish Slit Camera Void",
        type: "Telemetry",
        sourceRef: "EV-003-SLIT",
        timestamp: "19:47:14",
        observation:
          "Optical strip overexposed by mist scatter; RFID mat recorded #104 and #109 within 0.04s.",
        linkedClaimStatus: "unknown",
        previewText: "TRANSPONDER MAT 01 // #104 28:14.08 // #109 28:14.12 // OPTICAL FRAME: NULL",
      },
    ],
    echoes: [
      {
        id: "fecho-1",
        speaker: "Elena Rostova",
        role: "Bib #104 · Post-Race Audio",
        durationSec: 38,
        recordedAt: "20:04 WET",
        sourceRef: "AUD-003-E",
        waveform: [22, 41, 63, 85, 58, 44, 71, 90, 74, 49, 32, 68, 81, 56, 39, 27, 52, 77, 63, 42, 30, 65, 79, 51, 34, 21, 47, 62, 38, 25],
        markers: [
          {
            timeSec: 11,
            label: "Floodlight Wall",
            quote: "At fifty meters out it wasn't darkness—it was pure white glare.",
            status: "agreed",
          },
          {
            timeSec: 27,
            label: "Tape Contact",
            quote: "I leaned because I felt fabric catch across my collar.",
            status: "disputed",
          },
        ],
      },
    ],
    graph: {
      nodes: [
        { id: "fsrc-a", kind: "source", title: "Soren Halvorsen", subtitle: "Referee · SRC-003-A", sourceRef: "SRC-003-A", x: 20, y: 30 },
        { id: "fsrc-b", kind: "source", title: "Elena Rostova", subtitle: "Bib #104 · SRC-003-B", sourceRef: "SRC-003-B", x: 20, y: 230 },
        { id: "fclm-1", kind: "claim", status: "agreed", title: "Dense fog reduced visibility <15m", subtitle: "Confirmed across all witnesses", sourceRef: "SRC-003-A, EV-003-IMG", x: 430, y: 20 },
        { id: "fclm-2", kind: "claim", status: "disputed", title: "Finish tape was absent at 19:47", subtitle: "Referee vs. Runner tactile claim", sourceRef: "SRC-003-A vs SRC-003-B", x: 430, y: 215 },
        { id: "fclm-3", kind: "claim", status: "unknown", title: "Which athlete broke visual plane first", subtitle: "Slit camera blinded by mist", sourceRef: "EV-003-SLIT", x: 820, y: 185 },
      ],
      edges: [
        { id: "fe1", source: "fsrc-a", target: "fclm-1", relation: "supports", label: "Logged gust" },
        { id: "fe2", source: "fsrc-b", target: "fclm-1", relation: "supports", label: "White glare" },
        { id: "fe3", source: "fsrc-a", target: "fclm-2", relation: "supports", label: "Cleared tape" },
        { id: "fe4", source: "fsrc-b", target: "fclm-2", relation: "contradicts", label: "Felt contact" },
        { id: "fe5", source: "fclm-2", target: "fclm-3", relation: "unresolved", label: "Undetermined" },
      ],
    },
    visitorInterpretations: [
      {
        id: "fvi-1",
        label: "Loose Ribbon Remnant",
        summary: "A broken length of tape blown across lane three brushed #104 after stanchions fell.",
        sharePercent: 49,
      },
      {
        id: "fvi-2",
        label: "Sensory Expectation Under Fatigue",
        summary: "High exertion and whiteout triggered phantom tactile anticipation at the finish line.",
        sharePercent: 33,
      },
      {
        id: "fvi-3",
        label: "Premature Apron Breakdown",
        summary: "Officials misjudged lap count in fog and began dismantling prematurely.",
        sharePercent: 18,
      },
    ],
  },
];

export function getExhibitionBySlug(slug: string): Exhibition | undefined {
  return EXHIBITIONS.find((ex) => ex.slug === slug);
}
