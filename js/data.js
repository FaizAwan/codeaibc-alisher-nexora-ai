/* ===== NEXORA AI — tool catalog & demo content ===== */
const CATS = [
  { id:'chat',        name:'AI Chat & Assistants', icon:'bot' },
  { id:'image',       name:'AI Image Generation',  icon:'image' },
  { id:'video',       name:'AI Video Generation',  icon:'video' },
  { id:'audio',       name:'AI Audio & Voice',     icon:'audio-lines' },
  { id:'productivity',name:'AI Productivity',     icon:'zap' },
  { id:'developer',   name:'AI Developer Tools',   icon:'code' },
];

/* input spec: kind 'text'|'textarea'|'file'|'select', options for select */
const TOOLS = [
  {id:'ai-chatbot',name:'AI Chatbot',cat:'chat',icon:'message-circle',pop:98,added:8,desc:'Conversational assistant for support, ideas and answers.',input:'textarea',ph:'Ask me anything…'},
  {id:'writing-assistant',name:'AI Writing Assistant',cat:'chat',icon:'pen-line',pop:95,added:7,desc:'Draft, rewrite and polish any text in your tone.',input:'textarea',ph:'Paste or write your text…'},
  {id:'coding-assistant',name:'AI Coding Assistant',cat:'chat',icon:'terminal',pop:93,added:6,desc:'Pair-program with an assistant that knows your stack.',input:'textarea',ph:'Describe the code you need…'},
  {id:'research-assistant',name:'AI Research Assistant',cat:'chat',icon:'search',pop:84,added:5,desc:'Summarize sources and build structured research briefs.',input:'textarea',ph:'Research topic or question…'},
  {id:'pdf-assistant',name:'AI PDF Assistant',cat:'chat',icon:'file-text',pop:81,added:9,desc:'Chat with, summarize and extract data from PDFs.',input:'file',ph:'Upload a PDF to begin'},
  {id:'text-to-image',name:'Text-to-Image',cat:'image',icon:'image-plus',pop:99,added:10,desc:'Turn prompts into stunning, high-resolution visuals.',input:'textarea',ph:'A neon city at dusk, cinematic…'},
  {id:'image-editor',name:'AI Image Editor',cat:'image',icon:'wand-2',pop:88,added:6,desc:'Retouch, restyle and extend images with prompts.',input:'file',ph:'Upload an image to edit'},
  {id:'bg-remover',name:'Background Remover',cat:'image',icon:'scissors',pop:90,added:4,desc:'One-click clean cutouts with transparent edges.',input:'file',ph:'Upload an image'},
  {id:'logo-generator',name:'AI Logo Generator',cat:'image',icon:'shapes',pop:86,added:7,desc:'Brand-ready logo concepts from a short brief.',input:'text',ph:'Brand name + style, e.g. "Nova, minimal tech"'},
  {id:'photo-enhancer',name:'AI Photo Enhancer',cat:'image',icon:'sparkles',pop:79,added:3,desc:'Upscale, denoise and color-correct photos.',input:'file',ph:'Upload a photo'},
  {id:'text-to-video',name:'Text-to-Video',cat:'video',icon:'clapperboard',pop:96,added:9,desc:'Generate short video clips from text descriptions.',input:'textarea',ph:'Describe the scene to animate…'},
  {id:'image-to-video',name:'Image-to-Video',cat:'video',icon:'film',pop:85,added:8,desc:'Bring still images to life with motion.',input:'file',ph:'Upload a still image'},
  {id:'video-editor',name:'AI Video Editor',cat:'video',icon:'scissors-line-dashed',pop:82,added:5,desc:'Auto-cut, caption and score your footage.',input:'file',ph:'Upload a video clip'},
  {id:'avatar-generator',name:'AI Avatar Generator',cat:'video',icon:'user-round',pop:87,added:6,desc:'Studio-quality talking avatars from a photo.',input:'file',ph:'Upload a portrait photo'},
  {id:'video-summarizer',name:'Video Summarizer',cat:'video',icon:'list-video',pop:74,added:4,desc:'Key moments, chapters and takeaways from any video.',input:'file',ph:'Upload or link a video'},
  {id:'text-to-speech',name:'Text-to-Speech',cat:'audio',icon:'volume-2',pop:92,added:7,desc:'Natural voices in 40+ languages and styles.',input:'textarea',ph:'Type the script to narrate…'},
  {id:'speech-to-text',name:'Speech-to-Text',cat:'audio',icon:'mic',pop:83,added:5,desc:'Accurate transcription with speaker labels.',input:'file',ph:'Upload audio to transcribe'},
  {id:'voice-generator',name:'AI Voice Generator',cat:'audio',icon:'audio-waveform',pop:89,added:8,desc:'Custom cloned voices for narration and ads.',input:'textarea',ph:'Script + voice description…'},
  {id:'music-generator',name:'AI Music Generator',cat:'audio',icon:'music',pop:91,added:9,desc:'Royalty-free tracks from a mood and genre prompt.',input:'text',ph:'e.g. "lo-fi chill, rainy night"'},
  {id:'podcast-creator',name:'AI Podcast Creator',cat:'audio',icon:'podcast',pop:76,added:6,desc:'Turn notes into produced podcast episodes.',input:'textarea',ph:'Episode notes or outline…'},
  {id:'presentation-maker',name:'AI Presentation Maker',cat:'productivity',icon:'presentation',pop:94,added:8,desc:'Deck outlines, slides and speaker notes in minutes.',input:'textarea',ph:'Topic and audience…'},
  {id:'resume-builder',name:'AI Resume Builder',cat:'productivity',icon:'file-user',pop:88,added:5,desc:'ATS-ready resumes tailored to each job post.',input:'textarea',ph:'Your experience + target role…'},
  {id:'website-builder',name:'AI Website Builder',cat:'productivity',icon:'layout-template',pop:93,added:10,desc:'Launch-ready landing pages from a description.',input:'textarea',ph:'Describe the site you want…'},
  {id:'doc-generator',name:'AI Document Generator',cat:'productivity',icon:'file-check',pop:78,added:4,desc:'Proposals, contracts and reports from bullet points.',input:'textarea',ph:'Document type + key points…'},
  {id:'data-analyzer',name:'AI Data Analyzer',cat:'productivity',icon:'bar-chart-3',pop:85,added:7,desc:'Upload data, get charts, trends and insights.',input:'file',ph:'Upload CSV / Excel'},
  {id:'code-generator',name:'Code Generator',cat:'developer',icon:'code-2',pop:97,added:9,desc:'Production-ready functions and components on demand.',input:'textarea',ph:'Describe the function or component…'},
  {id:'bug-fixer',name:'Bug Fixer',cat:'developer',icon:'bug',pop:90,added:6,desc:'Paste an error, get the root cause and a patch.',input:'textarea',ph:'Paste code + error message…'},
  {id:'code-explainer',name:'Code Explainer',cat:'developer',icon:'book-open',pop:80,added:5,desc:'Line-by-line explanations for any codebase.',input:'textarea',ph:'Paste the code to explain…'},
  {id:'sql-generator',name:'SQL Generator',cat:'developer',icon:'database',pop:84,added:7,desc:'Natural language to optimized, safe SQL.',input:'text',ph:'e.g. "top 10 customers by revenue in 2024"'},
  {id:'api-assistant',name:'API Assistant',cat:'developer',icon:'plug-zap',pop:77,added:8,desc:'Design, document and debug REST & GraphQL APIs.',input:'textarea',ph:'Endpoint or spec to work on…'},
];

const PLANS = {
  free:{name:'Free',monthly:0,yearly:0,credits:25,desc:'For trying things out',features:['25 credits / month','5 starter tools','7-day history','Community support']},
  pro:{name:'Pro',monthly:19,yearly:15,credits:500,desc:'For serious creators',features:['500 credits / month','All 30 tools','Priority processing','90-day history','Export & API access'],featured:true},
  ultra:{name:'Ultra',monthly:49,yearly:39,credits:2000,desc:'For teams & power users',features:['2,000 credits / month','All premium integrations','Fastest priority queue','Unlimited history','Early access to new tools']},
};

const TESTIMONIALS = [
  {name:'Amira Hassan',role:'Content Lead, Loopwise',text:'NEXORA replaced four separate subscriptions for our team. The writing assistant alone saves me hours every week.'},
  {name:'Diego Ferreira',role:'Indie Game Developer',text:'Text-to-image and the code generator in one dashboard is genuinely unfair. My pipeline has never been this fast.'},
  {name:'Sarah Chen',role:'Founder, Brightstack',text:'We shipped our landing page, brand assets and pitch deck in a single afternoon. The UI feels like a product from the future.'},
];

/* Demo-mode sample outputs, keyed by category */
const DEMO_OUTPUT = {
  chat:{type:'text',text:'Here is a structured answer to your request:\n\n1. Key idea — the core concept, stated plainly and backed by context.\n2. Practical steps — three concrete actions you can take today.\n3. Watch-outs — the two most common mistakes and how to avoid them.\n\nWant me to go deeper on any point, or adapt the tone?'},
  image:{type:'image',caption:'Generated 1024×640 concept render (demo preview)'},
  video:{type:'image',caption:'4-second 1080p clip preview (demo frame)'},
  audio:{type:'text',text:'▶ Audio script ready (demo preview)\n\n[00:00] Soft synth pad fades in — 120 BPM\n[00:04] Narration: "Welcome to NEXORA AI."\n[00:12] Chorus builds with layered strings\n[00:24] Outro fade with brand sting\n\nIn production this renders to a downloadable MP3/WAV.'},
  productivity:{type:'text',text:'DOCUMENT DRAFT (demo preview)\n\n— Executive summary: one paragraph framing the goal, audience and expected outcome.\n— Section 1: Background & context, with the three data points that matter.\n— Section 2: Recommendation, with trade-offs made explicit.\n— Section 3: 30/60/90-day rollout plan with owners.\n\nFormat options: DOCX, PDF, Notion export.'},
  developer:{type:'text',text:'// Generated code (demo preview)\n\nexport async function createUser(data) {\n  const { name, email } = parseInput(data);\n  const exists = await db.users.findByEmail(email);\n  if (exists) throw new ConflictError("Email already registered");\n  const user = await db.users.insert({ name, email, createdAt: new Date() });\n  return sanitize(user);\n}\n\n// Complexity: O(1) lookups via indexed email column.'},
};

const STATS = [
  {b:'30+',s:'AI tools in one workspace'},
  {b:'120k+',s:'generations created'},
  {b:'99.9%',s:'uptime & reliability'},
  {b:'4.9/5',s:'average user rating'},
];