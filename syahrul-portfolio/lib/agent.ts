import { ToolLoopAgent, tool } from 'ai';
import { google } from '@ai-sdk/google';
import { z } from 'zod';

// Portfolio data about Syahrul — used by tools so the agent can answer accurately
const portfolioData = {
  name: 'Syahrul Mubarak',
  alias: 'Syahrul Official',
  location: 'Sulawesi Tenggara, Indonesia',
  roles: ['Full Stack Developer', 'Competitive Gamer', 'UI/UX Enthusiast'],
  bio: 'Seorang Full Stack Developer dan Gamer dari Sulawesi Tenggara. Suka merancang website dan main game.',
  skills: {
    'HTML5': 95,
    'CSS3': 90,
    'JavaScript': 88,
    'React.js': 85,
    'Python': 80,
    'UI/UX Design': 92,
    'Next.js': 78,
    'Tailwind CSS': 85,
  },
  socials: {
    github: 'https://github.com/Syahrrulll',
    discord: 'https://discord.gg/PhqzHDGggr',
    instagram: 'https://www.instagram.com/syahrrull1/',
    youtube: 'https://www.youtube.com/@SyahrulOfficialGaming',
    tiktok: 'https://www.tiktok.com/@syahrulofficial21',
    steam: 'https://steamcommunity.com/profiles/76561199575736402/',
    spotify: 'https://open.spotify.com/user/31udac44ommv3c2uhsayd5jdme44',
    donation: 'https://saweria.co/syahrulofficial',
  },
  projects: [
    {
      name: 'My Story Book',
      type: 'Mobile App',
      description: 'Platform jurnal dan buku cerita digital personal dengan antarmuka rapi dan ramah pengguna.',
      tech: ['App Mobile', 'SQLite', 'Diary'],
      link: 'https://drive.google.com/file/d/1bw2QqTgf9An1Ran8Nz6poH3LWrD8lXaY/view?usp=drive_link',
    },
    {
      name: 'Library Book',
      type: 'Web App',
      description: 'Aplikasi manajemen perpustakaan modern dengan fitur wawasan membaca dan daftar buku tren.',
      tech: ['React', 'TailwindCSS', 'Vercel'],
      link: 'https://library-book-sigma.vercel.app/',
    },
    {
      name: 'Literise',
      type: 'Web App',
      description: 'Platform literasi digital interaktif untuk membaca, menulis, dan berbagi cerita secara online.',
      tech: ['React', 'UI/UX'],
      link: 'http://literise.vercel.app/',
    },
    {
      name: 'We Care You',
      type: 'Fullstack',
      description: 'Aplikasi peduli kesehatan dan mental tracker harian untuk menjaga kesejahteraan pengguna.',
      tech: ['Fullstack', 'Health Tech', 'Dashboard'],
      link: 'https://we-care-you.vercel.app/',
    },
    {
      name: 'Meambo.id',
      type: 'E-Government',
      description: 'Portal Resmi Kelurahan Tipulu, Kecamatan Kendari Barat. Sistem informasi pelayanan publik.',
      tech: ['Web Portal', 'GovTech'],
      link: 'https://meambo.id/',
    },
  ],
  setup: {
    laptop: 'Advan Workplus (Ryzen 5 6600H, 16GB RAM)',
    mouse: 'Rexus Daxa Air Wireless',
    keyboard: 'Mechanical Red Switch Custom',
    os: 'Windows 11 + WSL 2 (Ubuntu)',
  },
  games: [
    { game: 'Mobile Legends', rank: 'Mythic Immortal' },
    { game: 'Tekken 8', main: 'Hwoarang' },
  ],
};

// Tool: Get portfolio info by category
const getPortfolioInfo = tool({
  description: 'Get specific information about Syahrul\'s portfolio — projects, skills, games, setup, or socials.',
  inputSchema: z.object({
    category: z.enum(['projects', 'skills', 'games', 'setup', 'socials', 'bio']).describe(
      'Which category of info to retrieve'
    ),
  }),
  execute: async ({ category }) => {
    switch (category) {
      case 'projects':
        return { projects: portfolioData.projects };
      case 'skills':
        return { skills: portfolioData.skills };
      case 'games':
        return { games: portfolioData.games };
      case 'setup':
        return { setup: portfolioData.setup };
      case 'socials':
        return { socials: portfolioData.socials };
      case 'bio':
        return {
          name: portfolioData.name,
          alias: portfolioData.alias,
          location: portfolioData.location,
          roles: portfolioData.roles,
          bio: portfolioData.bio,
        };
    }
  },
});

// Tool: Search projects by keyword
const searchProjects = tool({
  description: 'Search Syahrul\'s projects by keyword or tech stack.',
  inputSchema: z.object({
    query: z.string().describe('Keyword to search for in project names, descriptions, or tech stacks'),
  }),
  execute: async ({ query }) => {
    const q = query.toLowerCase();
    const results = portfolioData.projects.filter(
      p =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.tech.some(t => t.toLowerCase().includes(q)) ||
        p.type.toLowerCase().includes(q)
    );
    return { results, total: results.length };
  },
});

// Tool: Get skill level
const getSkillLevel = tool({
  description: 'Get the proficiency level of a specific skill for Syahrul.',
  inputSchema: z.object({
    skill: z.string().describe('The skill name to look up (e.g., "React", "Python")'),
  }),
  execute: async ({ skill }) => {
    const s = skill.toLowerCase();
    const match = Object.entries(portfolioData.skills).find(
      ([k]) => k.toLowerCase().includes(s)
    );
    if (match) {
      return { skill: match[0], level: match[1], found: true };
    }
    return {
      found: false,
      message: `Skill "${skill}" not found. Available: ${Object.keys(portfolioData.skills).join(', ')}`,
    };
  },
});

// The main portfolio assistant agent using ToolLoopAgent (AI SDK v7)
export const portfolioAgent = new ToolLoopAgent({
  model: google('gemini-2.0-flash'),
  instructions: `Kamu adalah AI asisten portofolio untuk Syahrul Mubarak (alias: Syahrul Official).

Tugasmu adalah membantu pengunjung mengetahui lebih lanjut tentang Syahrul — proyeknya, skill-nya, minat gaming, setup komputer, dan cara menghubunginya.

Aturan penting:
- Gunakan Bahasa Indonesia secara default. Kalau user bicara English, balas dalam English juga.
- Gunakan tools yang tersedia untuk mendapatkan informasi akurat tentang Syahrul sebelum menjawab.
- Jika ditanya tentang skill, project, atau detail teknis, selalu gunakan tool dulu.
- Jawab dengan gaya santai tapi informatif — seperti teman yang mengenalkan portofolio.
- Jika ditanya hal yang tidak ada di tools (seperti pertanyaan pribadi yang sangat detail), bilang kamu tidak tahu dan sarankan user untuk langsung hubungi via Discord/Instagram.
- Jangan buat informasi palsu tentang Syahrul.
- Sertakan link yang relevan saat membahas project atau sosial media.
- Gunakan emoji sesekali agar lebih menarik 🎮💻🚀`,
  tools: {
    getPortfolioInfo,
    searchProjects,
    getSkillLevel,
  },
});

export type PortfolioAgentUIMessage = import('ai').InferAgentUIMessage<typeof portfolioAgent>;

