import AsyncStorage from '@react-native-async-storage/async-storage';
import url from '@/constants/backurl';

export const ADMIN_BLOGS_STORAGE_KEY = '@skillswap/admin_blogs';

export interface BlogContentSection {
  heading?: string;
  subheading?: string;
  image?: string;
  imageCaption?: string;
  paragraphs: string[];
  quote?: string;
  keyTakeaways?: string[];
  keyPointsTitle?: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  coverAlt?: string;
  excerpt: string;
  category: 'Skill Exchange' | 'Teaching Tips' | 'Tech & Coding' | 'Career Growth' | 'Languages' | 'Platform Guides';
  categoryColor: string;
  coverImage: any;
  coverImageAlt?: string;
  author: {
    name: string;
    role: string;
    avatar: string;
  };
  publishedAt: string;
  readTime: string;
  tags: string[];
  featured?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string;
  seoSchema?: string;
  content: BlogContentSection[];
}

export const BLOG_CATEGORIES = [
  'All',
  'Skill Exchange',
  'Teaching Tips',
  'Tech & Coding',
  'Career Growth',
  'Languages',
  'Platform Guides',
] as const;

export const BLOG_POSTS: BlogPost[] = [
  {
    id: 'blog-1',
    slug: 'art-of-skill-swapping',
    title: 'The Art of Skill Swapping: How to Trade Knowledge Without Spending a Rupee',
    excerpt:
      'Discover how peer-to-peer barter is democratizing education. Learn the exact framework for structuring balanced 1-on-1 swaps and getting the most out of every exchange.',
    category: 'Skill Exchange',
    categoryColor: '#6366F1',
    coverImage: '/images/home/Art of Skill Swap on Leteski.avif',
    coverImageAlt: 'Leteski Skill Swap',
    author: {
      name: 'Alex Morgan',
      role: 'Staff Frontend Engineer & Mentor',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?fit=crop&w=150&h=150&q=80&auto=format',
    },
    publishedAt: 'Nov 22, 2026',
    readTime: '5 min read',
    tags: ['Skill Swap', 'Barter Learning', 'Peer Coaching', 'Productivity'],
    featured: true,
    content: [
      {
        heading: 'Why Skill Swapping Beats Traditional Online Courses',
        paragraphs: [
          'Pre-recorded video tutorials have an average completion rate of less than 6%. When you learn in isolation, questions pile up, accountability drops, and you miss the nuanced feedback only a practicing expert can offer.',
          'Skill swapping flips this paradigm completely. Instead of paying thousands of dollars for course libraries you will never finish, you trade an hour of what you excel at for an hour of what you need. A software developer teaches Python to a digital marketer, while the marketer teaches conversion optimization in return.',
        ],
        quote: 'Knowledge is the only currency that multiplies when you spend it with someone else.',
      },
      {
        heading: 'The 3 Pillars of a Successful Knowledge Exchange',
        paragraphs: [
          'First, set clear micro-goals before each live call. Rather than saying "teach me guitar," agree to learn "the 4 core open chords and smooth transition drills in 45 minutes."',
          'Second, split the session evenly or alternate weeks. In a 60-minute swap, dedicate the first 30 minutes to one discipline and the remaining 30 minutes to the other. Both partners stay invested and motivated.',
          'Third, leverage built-in collaborative tools. Use screen sharing, shared code sandboxes, and shared document notes during the video call so key learnings are captured permanently.',
        ],
        keyTakeaways: [
          'Define narrow, measurable micro-objectives for every 30-minute swap session.',
          'Alternate roles actively: teacher in half 1, enthusiastic student in half 2.',
          'Leave verified ratings and reviews on Leteski to build your community trust badge.',
        ],
      },
      {
        heading: 'Getting Started on Leteski Today',
        paragraphs: [
          'Create your profile listing 2-3 skills you can confidently teach and 2 skills you are eager to master. Our matching algorithm automatically pairs you with compatible community partners in real time.',
        ],
      },
    ],
  },
  {
    id: 'blog-2',
    slug: 'teach-first-group-class',
    title: 'How to Teach Your First Live Group Class on Leteski (And Earn Real Credits)',
    excerpt:
      'Step-by-step blueprint from crafting an engaging curriculum and scheduling group workshops to managing interactive video calls and unlocking creator earnings.',
    category: 'Teaching Tips',
    categoryColor: '#EC4899',
    coverImage: '/images/home/How to Teach on Leteski.avif',
    coverAlt: 'How to Teach Your First Live Group Class on Leteski',
    author: {
      name: 'Priya Sharma',
      role: 'Creative Director & Design Instructor',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?fit=crop&w=150&h=150&q=80&auto=format',
    },
    publishedAt: 'Nov 20, 2026',
    readTime: '6 min read',
    tags: ['Group Classes', 'Teaching', 'Credit Earnings', 'Classroom Guide'],
    featured: true,
    content: [
      {
        heading: 'Transitioning from 1-on-1 to Group Teaching',
        paragraphs: [
          'Teaching 1-on-1 is personal and reactive, but hosting a live group class scales your impact exponentially. On Leteski, educators can host single masterclasses or recurring cohort-based bootcamps with up to 50 active students.',
          'Group dynamics also spark peer discussions. Students frequently help answer each other\'s questions in the live chat, creating a vibrant learning pod.',
        ],
      },
      {
        heading: 'Structuring an Unforgettable 60-Minute Workshop',
        paragraphs: [
          '0-10 min: The Hook and Context. Explain what problem you are solving today and why it matters in real life.',
          '10-35 min: Live Demonstration. Share your screen and build the concept from scratch. Avoid bullet-point slides; show real code, real Figma files, or live acoustic chords.',
          '35-50 min: Guided Student Practice. Give attendees a 10-minute challenge to try while you provide live feedback.',
          '50-60 min: Q&A and Next Steps. Share reference resources from the Leteski Resource Library and assign optional homework.',
        ],
        keyTakeaways: [
          'Keep slides to a minimum — focus on live, practical demonstrations.',
          'Set realistic seat caps (10-25 seats) for your first few classes to maintain high engagement.',
          'Every enrolled seat earns you Leteski credits (1 Credit = ₹1) directly credited to your wallet.',
        ],
      },
    ],
  },
  {
    id: 'blog-3',
    slug: 'high-demand-skills-2026',
    title: 'Top 10 High-Demand Skills You Can Learn Through 1-on-1 Swaps in 2026',
    excerpt:
      'From AI prompt engineering and Fullstack React 19 to Figma design systems and conversational Spanish — these are the skills members are swapping for right now.',
    category: 'Career Growth',
    categoryColor: '#10B981',
    coverImage: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?fit=crop&w=800&h=450&q=80&auto=format',
    author: {
      name: 'David Ross',
      role: 'Career Strategy Coach & ESL Specialist',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?fit=crop&w=150&h=150&q=80&auto=format',
    },
    publishedAt: 'Nov 18, 2026',
    readTime: '4 min read',
    tags: ['Tech Skills', 'Future of Work', 'Career 2026', 'In-Demand'],
    featured: true,
    content: [
      {
        heading: 'The Shift Toward Practical, Verified Competence',
        paragraphs: [
          'Hiring managers and founders care less about paper certificates and more about tangible problem-solving. In 2026, the fastest way to acquire cutting-edge domain knowledge is directly from engineers and creatives currently building in the field.',
        ],
      },
      {
        heading: 'The Most Popular Swaps on Leteski This Quarter',
        paragraphs: [
          '1. Fullstack React 19 & Next.js App Router Architecture: Seasoned developers help junior devs navigate server actions, caching, and state management.',
          '2. Practical AI Workflow Automation: Learning how to integrate LLMs, function calling, and structured JSON outputs into everyday apps.',
          '3. UI/UX Figma Design Systems: Moving beyond pretty screens to tokenized design systems that translate directly to React code.',
          '4. Spoken English & Accent Neutralization: Software professionals preparing for remote international client calls and pitch decks.',
          '5. Performance Marketing & Organic Growth: Founders swapping equity strategy advice in exchange for hands-on meta ad optimization.',
        ],
        keyTakeaways: [
          'Identify your complementary superpower — technical skills pair remarkably well with communication coaching.',
          'Document projects you build during swaps in your public Leteski showcase.',
        ],
      },
    ],
  },
  {
    id: 'blog-4',
    slug: 'credit-economy-explained',
    title: 'Understanding the Leteski Credit Economy: How 1 Credit = ₹1 Works',
    excerpt:
      'Everything you need to know about earning credits by teaching, redeeming them for classes and coaching, and requesting direct cash payouts to your bank account.',
    category: 'Platform Guides',
    categoryColor: '#8B5CF6',
    coverImage: 'https://images.unsplash.com/photo-1553729459-efe14ef6055d?fit=crop&w=800&h=450&q=80&auto=format',
    author: {
      name: 'Sara Chen',
      role: 'Product Lead & Community Architect',
      avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?fit=crop&w=150&h=150&q=80&auto=format',
    },
    publishedAt: 'Nov 15, 2026',
    readTime: '5 min read',
    tags: ['Platform Economy', 'Credits', 'Payouts', 'Monetization'],
    featured: false,
    content: [
      {
        heading: 'Why We Built a 1:1 Credit Model',
        paragraphs: [
          'Many platforms invent obscure token points with fluctuating exchange rates. On Leteski, we believe in radical transparency: 1 Credit is strictly pegged to ₹1 (INR).',
          'When you teach a student, host a workshop, or complete verified milestones, you receive credits directly in your wallet. These credits never expire.',
        ],
      },
      {
        heading: 'Two Ways to Use Your Balance',
        paragraphs: [
          'Option A: Reinvest in Your Own Growth. Use your credits to unlock premium masterclasses or hire specialist mentors without entering credit card details.',
          'Option B: Cash Out Anytime. When your wallet reaches the minimum payout threshold, submit a withdrawal request. Our finance team processes payouts directly via UPI or IMPS within 24-48 business hours.',
        ],
        keyTakeaways: [
          '1 Credit is always equal to ₹1 with 0 hidden currency conversions.',
          'Earnings are transparently tracked with itemized receipts in your Earnings Dashboard.',
          'Verified teachers enjoy prioritized payout processing.',
        ],
      },
    ],
  },
  {
    id: 'blog-5',
    slug: 'language-barter-fluency',
    title: 'Why Language Barter Beats Traditional Apps for Real-World Fluency',
    excerpt:
      'Memorizing flashcards only gets you so far. Why 30 minutes of live conversation with a native speaker accelerates conversational confidence and accent reduction.',
    category: 'Languages',
    categoryColor: '#F59E0B',
    coverImage: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?fit=crop&w=800&h=450&q=80&auto=format',
    author: {
      name: 'Carlos Ramirez',
      role: 'Native Spanish Coach & Translator',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?fit=crop&w=150&h=150&q=80&auto=format',
    },
    publishedAt: 'Nov 12, 2026',
    readTime: '4 min read',
    tags: ['Language Exchange', 'Spanish', 'Speaking Practice', 'ESL'],
    featured: false,
    content: [
      {
        heading: 'The "Silent Student" Trap in Language Learning',
        paragraphs: [
          'Thousands of learners spend two years on vocabulary apps yet freeze when ordering food in Madrid or presenting to a foreign client. Why? Because language is fundamentally a social muscle, not a memorization quiz.',
          'In a Leteski language swap, you get continuous emotional feedback, colloquial idioms, and natural rhythm that no software algorithm can replicate.',
        ],
      },
      {
        heading: 'The 15-Minute Rule for Dual-Language Swaps',
        paragraphs: [
          'During a 30-minute swap between a native Spanish speaker and a native Hindi/English speaker:',
          'First 15 Minutes: Speak 100% in Spanish. The native speaker corrects mistakes gently in real time.',
          'Second 15 Minutes: Switch entirely to Hindi or English. The roles invert effortlessly.',
          'Both learners walk away having practiced both speaking and active listening in an authentic, supportive environment.',
        ],
      },
    ],
  },
  {
    id: 'blog-6',
    slug: 'peer-mock-interviews-tech',
    title: 'Peer Mock Interviews: The Secret Weapon for Tech Job Seekers',
    excerpt:
      'How software engineers and product designers use Leteski video calls and collaborative code sharing to practice realistic technical rounds and land top offers.',
    category: 'Tech & Coding',
    categoryColor: '#059669',
    coverImage: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?fit=crop&w=800&h=450&q=80&auto=format',
    author: {
      name: 'Rahul Verma',
      role: 'Senior Fullstack Engineer & Tech Mentor',
      avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?fit=crop&w=150&h=150&q=80&auto=format',
    },
    publishedAt: 'Nov 08, 2026',
    readTime: '6 min read',
    tags: ['Mock Interviews', 'Coding Rounds', 'System Design', 'Interview Prep'],
    featured: false,
    content: [
      {
        heading: 'Why Practicing Alone Leaves You Blind to Weaknesses',
        paragraphs: [
          'Solving LeetCode problems on a quiet screen does not prepare you for the pressure of explaining your thought process out loud to a live senior interviewer while debugging edge cases.',
          'Peer mock interviews simulate actual interview conditions. By alternating between the interviewer and candidate seats, you also learn what hiring managers look for in clarity, architectural trade-offs, and communication.',
        ],
        keyTakeaways: [
          'Practice thinking out loud: communication accounts for 50% of technical interview evaluations.',
          'Conduct at least 5 peer mock rounds before your on-site interviews.',
          'Review the recorded session afterwards to spot filler words and hesitation.',
        ],
      },
    ],
  },
];

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  const clean = String(slug || '').trim().toLowerCase();
  return BLOG_POSTS.find((p) => p.slug.toLowerCase() === clean || p.id.toLowerCase() === clean);
}

export async function getPersistedBlogBySlug(slug: string): Promise<BlogPost | undefined> {
  const clean = String(slug || '').trim().toLowerCase();
  try {
    const res = await fetch(`${url}/api/blogs/${encodeURIComponent(clean)}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.blog) {
        return data.blog as BlogPost;
      }
    }
  } catch {
    // fallback to full list below
  }
  const blogs = await getPersistedBlogs();
  return blogs.find((p) => p.slug.toLowerCase() === clean || p.id.toLowerCase() === clean);
}

export function getFeaturedBlogs(): BlogPost[] {
  return BLOG_POSTS.filter((p) => p.featured);
}

function mergeBlogsWithDefaults(dbBlogs: BlogPost[]): BlogPost[] {
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const merged: BlogPost[] = [];

  for (const b of dbBlogs) {
    if (!b || !b.slug) continue;
    seenIds.add(String(b.id));
    seenSlugs.add(String(b.slug).toLowerCase());
    merged.push(b);
  }

  for (const def of BLOG_POSTS) {
    if (!seenIds.has(String(def.id)) && !seenSlugs.has(String(def.slug).toLowerCase())) {
      merged.push(def);
    }
  }

  return merged;
}

export async function getPersistedBlogs(): Promise<BlogPost[]> {
  try {
    const res = await fetch(`${url}/api/blogs`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.blogs)) {
        const merged = mergeBlogsWithDefaults(data.blogs);
        await AsyncStorage.setItem(ADMIN_BLOGS_STORAGE_KEY, JSON.stringify(merged)).catch(() => {});
        return merged;
      }
    }
  } catch (e) {
    console.warn('[Blogs] Failed to fetch blogs from server:', e);
  }

  try {
    const raw = await AsyncStorage.getItem(ADMIN_BLOGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('[Blogs] Failed to read stored blogs:', e);
  }
  return BLOG_POSTS;
}

export async function savePersistedBlogs(blogs: BlogPost[]): Promise<void> {
  try {
    await AsyncStorage.setItem(ADMIN_BLOGS_STORAGE_KEY, JSON.stringify(blogs));
    if (typeof window !== 'undefined' && window.dispatchEvent) {
      window.dispatchEvent(new Event('leteski:blogs-updated'));
    }
  } catch (e) {
    console.error('[Blogs] Failed to save blogs:', e);
  }
}

export async function createBlogAPI(post: BlogPost, adminToken: string): Promise<BlogPost> {
  const res = await fetch(`${url}/api/blogs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify(post),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.blog) {
    throw new Error(data?.message || `Failed to publish blog (${res.status})`);
  }
  return data.blog as BlogPost;
}

export async function updateBlogAPI(id: string, post: BlogPost, adminToken: string): Promise<BlogPost> {
  const res = await fetch(`${url}/api/blogs/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify(post),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.blog) {
    throw new Error(data?.message || `Failed to update blog (${res.status})`);
  }
  return data.blog as BlogPost;
}

export async function toggleFeaturedBlogAPI(
  id: string,
  featured: boolean,
  fallbackPost: BlogPost,
  adminToken: string
): Promise<BlogPost> {
  const res = await fetch(`${url}/api/blogs/${encodeURIComponent(id)}/featured`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ featured, fallbackPost }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.blog) {
    throw new Error(data?.message || `Failed to update featured status (${res.status})`);
  }
  return data.blog as BlogPost;
}

export async function deleteBlogAPI(id: string, adminToken: string): Promise<void> {
  const res = await fetch(`${url}/api/blogs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${adminToken}`,
    },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.message || `Failed to delete blog (${res.status})`);
  }
}
