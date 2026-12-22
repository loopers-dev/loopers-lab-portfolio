/* Every image is a capture of the live site, exported by the showcase build. Order is the order
   the projects appear on the page and in the home column. */
export interface ShowcaseImage { src: string; w: number; h: number }
export interface ShowcaseProject {
    id: string;
    name: string;
    url: string | null;
    host: string;
    kind: { en: string; vi: string };
    fonts: string | null;
    accent: string;
    palette: { name: string; hex: string }[];
    mockup: string;
    board: string | null;
    desktop: ShowcaseImage[];
    mobile: ShowcaseImage[];
}

export const SHOWCASE: ShowcaseProject[] = [
    {
        id: "academix",
        name: "Academix",
        url: "https://academix.id.vn/",
        host: "academix.id.vn",
        kind: { en: "Online learning platform", vi: "N\u1ec1n t\u1ea3ng h\u1ecdc tr\u1ef1c tuy\u1ebfn" },
        fonts: "Inter",
        accent: "#3858F8",
        palette: [{"name": "Royal blue", "hex": "#3858F8"}, {"name": "Azure", "hex": "#60A5FA"}, {"name": "Ink", "hex": "#171717"}, {"name": "Mist", "hex": "#F3F4F6"}],
        mockup: "/showcase/academix/mockup.webp",
        board: "/showcase/academix/board.webp",
        desktop: [{"src": "/showcase/academix/d00.webp", "w": 1600, "h": 1000}, {"src": "/showcase/academix/d01.webp", "w": 1600, "h": 1000}, {"src": "/showcase/academix/d02.webp", "w": 1600, "h": 1000}, {"src": "/showcase/academix/d03.webp", "w": 1600, "h": 1000}, {"src": "/showcase/academix/d04.webp", "w": 1600, "h": 1000}, {"src": "/showcase/academix/d05.webp", "w": 1600, "h": 1000}, {"src": "/showcase/academix/d06.webp", "w": 1600, "h": 1000}, {"src": "/showcase/academix/d07.webp", "w": 1600, "h": 1000}],
        mobile: [{"src": "/showcase/academix/m00.webp", "w": 600, "h": 1298}, {"src": "/showcase/academix/m01.webp", "w": 600, "h": 1298}, {"src": "/showcase/academix/m02.webp", "w": 600, "h": 1298}, {"src": "/showcase/academix/m03.webp", "w": 600, "h": 1298}, {"src": "/showcase/academix/m04.webp", "w": 600, "h": 1298}, {"src": "/showcase/academix/m05.webp", "w": 600, "h": 1298}, {"src": "/showcase/academix/m06.webp", "w": 600, "h": 1298}],
    },
    {
        id: "ecofit",
        name: "EcoFit",
        url: "https://eco-fit.vercel.app/",
        host: "eco-fit.vercel.app",
        kind: { en: "Vintage marketplace", vi: "Ch\u1ee3 \u0111\u1ed3 vintage" },
        fonts: "Playfair Display, Crimson Pro",
        accent: "#B8860B",
        palette: [{"name": "Sepia", "hex": "#6B3A19"}, {"name": "Walnut", "hex": "#3D2210"}, {"name": "Cream", "hex": "#F5EBE0"}, {"name": "Parchment", "hex": "#E8D8C8"}, {"name": "Brass", "hex": "#B8860B"}],
        mockup: "/showcase/ecofit/mockup.webp",
        board: "/showcase/ecofit/board.webp",
        desktop: [{"src": "/showcase/ecofit/d00.webp", "w": 1600, "h": 1000}, {"src": "/showcase/ecofit/d01.webp", "w": 1600, "h": 1000}, {"src": "/showcase/ecofit/d02.webp", "w": 1600, "h": 1000}, {"src": "/showcase/ecofit/d03.webp", "w": 1600, "h": 1000}, {"src": "/showcase/ecofit/d04.webp", "w": 1600, "h": 1000}, {"src": "/showcase/ecofit/d05.webp", "w": 1600, "h": 1000}, {"src": "/showcase/ecofit/d06.webp", "w": 1600, "h": 1000}, {"src": "/showcase/ecofit/d07.webp", "w": 1600, "h": 1000}, {"src": "/showcase/ecofit/d08.webp", "w": 1600, "h": 1000}],
        mobile: [{"src": "/showcase/ecofit/m00.webp", "w": 600, "h": 1298}, {"src": "/showcase/ecofit/m01.webp", "w": 600, "h": 1298}, {"src": "/showcase/ecofit/m02.webp", "w": 600, "h": 1298}, {"src": "/showcase/ecofit/m03.webp", "w": 600, "h": 1298}, {"src": "/showcase/ecofit/m04.webp", "w": 600, "h": 1298}, {"src": "/showcase/ecofit/m05.webp", "w": 600, "h": 1298}, {"src": "/showcase/ecofit/m06.webp", "w": 600, "h": 1298}, {"src": "/showcase/ecofit/m07.webp", "w": 600, "h": 1298}, {"src": "/showcase/ecofit/m08.webp", "w": 600, "h": 1298}],
    },
    {
        id: "nclake",
        name: "NC Lake Homes",
        url: null,
        host: "NC Lake Homes",
        kind: { en: "Lakefront real estate", vi: "B\u1ea5t \u0111\u1ed9ng s\u1ea3n ven h\u1ed3" },
        fonts: null,
        accent: "#2E7D32",
        palette: [],
        mockup: "/showcase/nclake/mockup.webp",
        board: null,
        desktop: [{"src": "/showcase/nclake/d00.webp", "w": 1600, "h": 729}],
        mobile: [],
    },
    {
        id: "selecttech",
        name: "SelectTech Inc",
        url: "https://www.selecttechinc.com/",
        host: "selecttechinc.com",
        kind: { en: "Managed IT and cybersecurity", vi: "D\u1ecbch v\u1ee5 IT v\u00e0 an ninh m\u1ea1ng" },
        fonts: "Inter, JetBrains Mono",
        accent: "#38BDF8",
        palette: [{"name": "Sky", "hex": "#38BDF8"}, {"name": "Navy", "hex": "#0F172A"}, {"name": "Slate", "hex": "#475569"}, {"name": "Cloud", "hex": "#E2E8F0"}, {"name": "Mist", "hex": "#F8FAFC"}],
        mockup: "/showcase/selecttech/mockup.webp",
        board: "/showcase/selecttech/board.webp",
        desktop: [{"src": "/showcase/selecttech/d00.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech/d01.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech/d02.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech/d03.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech/d04.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech/d05.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech/d06.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech/d07.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech/d08.webp", "w": 1600, "h": 1000}],
        mobile: [{"src": "/showcase/selecttech/m00.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech/m02.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech/m03.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech/m04.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech/m05.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech/m06.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech/m07.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech/m08.webp", "w": 600, "h": 1298}],
    },
    {
        id: "selectsecurity",
        name: "Select Tech Security",
        url: "https://select-tech-security.vercel.app/",
        host: "select-tech-security.vercel.app",
        kind: { en: "Security installation", vi: "L\u1eafp \u0111\u1eb7t an ninh" },
        fonts: "Bahnschrift SemiCondensed",
        accent: "#F97316",
        palette: [{"name": "Signal blue", "hex": "#1255A6"}, {"name": "Navy", "hex": "#0A1630"}, {"name": "Orange", "hex": "#F97316"}, {"name": "Sky", "hex": "#38BDF8"}, {"name": "Paper", "hex": "#F3F6FA"}],
        mockup: "/showcase/selecttech-security/mockup.webp",
        board: "/showcase/selecttech-security/board.webp",
        desktop: [{"src": "/showcase/selecttech-security/d00.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech-security/d01.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech-security/d02.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech-security/d03.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech-security/d04.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech-security/d05.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech-security/d06.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech-security/d07.webp", "w": 1600, "h": 1000}, {"src": "/showcase/selecttech-security/d08.webp", "w": 1600, "h": 1000}],
        mobile: [{"src": "/showcase/selecttech-security/m00.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech-security/m01.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech-security/m02.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech-security/m03.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech-security/m04.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech-security/m05.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech-security/m06.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech-security/m07.webp", "w": 600, "h": 1298}, {"src": "/showcase/selecttech-security/m08.webp", "w": 600, "h": 1298}],
    },
    {
        id: "homesley",
        name: "Homesley Dental of Lenoir",
        url: "https://homesleyddslenoir.vercel.app/",
        host: "homesleyddslenoir.vercel.app",
        kind: { en: "Dental practice", vi: "Ph\u00f2ng nha khoa" },
        fonts: "Playfair Display, Plus Jakarta Sans",
        accent: "#C4A47E",
        palette: [{"name": "Bronze", "hex": "#7A5C3E"}, {"name": "Smoke", "hex": "#2E2721"}, {"name": "Bronze light", "hex": "#C4A47E"}, {"name": "Stone", "hex": "#E8DDCC"}, {"name": "Paper", "hex": "#F2EBE0"}],
        mockup: "/showcase/homesley/mockup.webp",
        board: "/showcase/homesley/board.webp",
        desktop: [{"src": "/showcase/homesley/d00.webp", "w": 1600, "h": 1000}, {"src": "/showcase/homesley/d01.webp", "w": 1600, "h": 1000}, {"src": "/showcase/homesley/d02.webp", "w": 1600, "h": 1000}, {"src": "/showcase/homesley/d03.webp", "w": 1600, "h": 1000}, {"src": "/showcase/homesley/d04.webp", "w": 1600, "h": 1000}, {"src": "/showcase/homesley/d05.webp", "w": 1600, "h": 1000}, {"src": "/showcase/homesley/d06.webp", "w": 1600, "h": 1000}, {"src": "/showcase/homesley/d07.webp", "w": 1600, "h": 1000}, {"src": "/showcase/homesley/d08.webp", "w": 1600, "h": 1000}],
        mobile: [{"src": "/showcase/homesley/m00.webp", "w": 600, "h": 1298}, {"src": "/showcase/homesley/m01.webp", "w": 600, "h": 1298}, {"src": "/showcase/homesley/m02.webp", "w": 600, "h": 1298}, {"src": "/showcase/homesley/m03.webp", "w": 600, "h": 1298}, {"src": "/showcase/homesley/m04.webp", "w": 600, "h": 1298}, {"src": "/showcase/homesley/m05.webp", "w": 600, "h": 1298}, {"src": "/showcase/homesley/m06.webp", "w": 600, "h": 1298}, {"src": "/showcase/homesley/m07.webp", "w": 600, "h": 1298}, {"src": "/showcase/homesley/m08.webp", "w": 600, "h": 1298}],
    },
    {
        id: "gialai",
        name: "Gia Lai Innovation Centre",
        url: "https://www.doimoisangtaogialai.vn/",
        host: "doimoisangtaogialai.vn",
        kind: { en: "Innovation centre, public sector", vi: "Trung t\u00e2m \u0111\u1ed5i m\u1edbi s\u00e1ng t\u1ea1o" },
        fonts: "Montserrat, Be Vietnam Pro",
        accent: "#EA1D2C",
        palette: [{"name": "Signal red", "hex": "#EA1D2C"}, {"name": "Ink", "hex": "#09090B"}, {"name": "Slate", "hex": "#1B1B1D"}, {"name": "Cloud", "hex": "#F8FAFC"}, {"name": "White", "hex": "#FFFFFF"}],
        mockup: "/showcase/gialai/mockup.webp",
        board: "/showcase/gialai/board.webp",
        desktop: [{"src": "/showcase/gialai/d00.webp", "w": 1600, "h": 1000}, {"src": "/showcase/gialai/d01.webp", "w": 1600, "h": 1000}, {"src": "/showcase/gialai/d02.webp", "w": 1600, "h": 1000}, {"src": "/showcase/gialai/d03.webp", "w": 1600, "h": 1000}, {"src": "/showcase/gialai/d04.webp", "w": 1600, "h": 1000}, {"src": "/showcase/gialai/d05.webp", "w": 1600, "h": 1000}, {"src": "/showcase/gialai/d06.webp", "w": 1600, "h": 1000}, {"src": "/showcase/gialai/d07.webp", "w": 1600, "h": 1000}, {"src": "/showcase/gialai/d08.webp", "w": 1600, "h": 1000}, {"src": "/showcase/gialai/d09.webp", "w": 1600, "h": 1000}, {"src": "/showcase/gialai/d10.webp", "w": 1600, "h": 1000}],
        mobile: [{"src": "/showcase/gialai/m00.webp", "w": 600, "h": 1298}, {"src": "/showcase/gialai/m01.webp", "w": 600, "h": 1298}, {"src": "/showcase/gialai/m02.webp", "w": 600, "h": 1298}, {"src": "/showcase/gialai/m03.webp", "w": 600, "h": 1298}, {"src": "/showcase/gialai/m04.webp", "w": 600, "h": 1298}, {"src": "/showcase/gialai/m05.webp", "w": 600, "h": 1298}, {"src": "/showcase/gialai/m06.webp", "w": 600, "h": 1298}]
    },
];
