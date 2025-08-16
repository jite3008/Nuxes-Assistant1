// Register the service worker for PWA capabilities
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/service-worker.js')
        .then(registration => {
            console.log('ServiceWorker registration successful with scope: ', registration.scope);
        })
        .catch(error => {
            console.log('ServiceWorker registration failed: ', error);
        });
    });
}

// --- START OF APP LOGIC ---
import { GoogleGenAI, Type } from "@google/genai";

// --- DOM ELEMENTS ---
const messageContainer = document.getElementById('message-list');
const messagesEnd = document.getElementById('messages-end');
const inputForm = document.getElementById('input-form');
const inputField = document.getElementById('input-field');
const sendButton = document.getElementById('send-btn');
const micButton = document.getElementById('mic-btn');
const attachFileButton = document.getElementById('attach-file-btn');
const fileInput = document.getElementById('file-input');
const imagePreviewContainer = document.getElementById('image-preview-container');
const imagePreview = document.getElementById('image-preview');
const removeImageButton = document.getElementById('remove-image-btn');
const ttsToggleButton = document.getElementById('tts-toggle');

// --- STATE ---
let messages = [];
let isLoading = false;
let isListening = false;
let attachedFile = null;
let imagePreviewUrl = '';
let isTtsEnabled = true;
let recognition = null;

// --- ICONS ---
const Icons = {
    Microphone: (isListening) => `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-6 h-6 transition-colors ${isListening ? 'text-red-500' : ''}">
            <path d="M8.25 4.5a3.75 3.75 0 1 1 7.5 0v8.25a3.75 3.75 0 1 1-7.5 0V4.5Z" />
            <path d="M6 10.5a.75.75 0 0 1 .75.75v1.5a5.25 5.25 0 1 0 10.5 0v-1.5a.75.75 0 0 1 1.5 0v1.5a6.75 6.75 0 1 1-13.5 0v-1.5a.75.75 0 0 1 .75-.75Z" />
        </svg>`,
    SpeakerOn: `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-6 h-6">
            <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 0 0 1.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.66 1.905H6.44l4.5 4.5c.944.945 2.56.276 2.56-1.06V4.06ZM18.584 12c0-1.857-.87-3.53-2.288-4.618l-1.24 1.24A2.989 2.989 0 0 1 15.75 12a2.989 2.989 0 0 1-.673 1.878l1.24 1.24C17.714 15.53 18.584 13.857 18.584 12ZM20.93 12c0-2.923-1.385-5.52-3.646-7.23l-1.24 1.24A5.47 5.47 0 0 1 18.75 12a5.47 5.47 0 0 1-2.706 4.79l1.24 1.24C19.546 17.52 20.93 14.923 20.93 12Z" />
        </svg>`,
    SpeakerOff: `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-6 h-6">
            <path d="M13.5 4.06c0-1.336-1.616-2.005-2.56-1.06l-4.5 4.5H4.508c-1.141 0-2.318.664-2.66 1.905A9.76 9.76 0 0 0 1.5 12c0 .898.121 1.768.35 2.595.341 1.24 1.518 1.905 2.66 1.905H6.44l4.5 4.5c.944.945 2.56.276 2.56-1.06V4.06Z" />
            <path fill-rule="evenodd" d="M17.842 15.158 16.38 13.696a.75.75 0 0 1 1.06-1.06l1.462 1.462a.75.75 0 0 1-1.06 1.06ZM21.192 18.508l-9-9a.75.75 0 0 1 1.06-1.06l9 9a.75.75 0 0 1-1.06 1.06Z" clip-rule="evenodd" />
            <path fill-rule="evenodd" d="m16.38 10.304 1.462-1.462a.75.75 0 0 1 1.06 1.06l-1.462 1.462a.75.75 0 0 1-1.06-1.06Z" clip-rule="evenodd" />
        </svg>`,
};

// --- GEMINI SERVICE LOGIC ---
if (!process.env.API_KEY) {
    console.error("API_KEY environment variable not set");
    alert("API_KEY is not configured. AI features will not work.");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const intentDetectionModel = "gemini-2.5-flash";
const searchModel = "gemini-2.5-flash";

const knownAppSchemes = {
    'instagram': 'instagram://','facebook': 'fb://','twitter': 'twitter://','x': 'twitter://','whatsapp': 'whatsapp://','snapchat': 'snapchat://','tiktok': 'tiktok://','linkedin': 'linkedin://','pinterest': 'pinterest://','slack': 'slack://','discord': 'discord://','telegram': 'tg://','zoom': 'zoomus://','reddit': 'reddit://','spotify': 'spotify:','youtube': 'youtube://','netflix': 'nflx://','soundcloud': 'soundcloud://','pandora': 'pandora://','apple music': 'music://','maps': 'googlemaps://','google maps': 'googlemaps://','waze': 'waze://','uber': 'uber://','lyft': 'lyft://','airbnb': 'airbnb://','gmail': 'googlegmail://','google drive': 'googledrive://','drive': 'googledrive://','google photos': 'googlephotos://','photos': 'googlephotos://','google calendar': 'googlecalendar://','calendar': 'googlecalendar://','google docs': 'googledocs://','docs': 'googledocs://','google sheets': 'googlesheets://','sheets': 'googlesheets://','google slides': 'googleslides://','slides': 'googleslides://','amazon': 'amazon://','ebay': 'ebay://','etsy': 'etsy://','walmart': 'walmart://','doordash': 'doordash://','grubhub': 'grubhub://','uber eats': 'ubereats://','evernote': 'evernote://','trello': 'trello://','asana': 'asana://','outlook': 'ms-outlook://','microsoft teams': 'msteams://','teams': 'msteams://','dropbox': 'dbx-dropbox://','paypal': 'paypal://','venmo': 'venmo://','cash app': 'cashapp://','duolingo': 'duolingo://',
};

const fileToGenerativePart = async (file) => {
  const base64EncodedDataPromise = new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
};

const getYouTubeVideoId = (url) => {
    try {
        if (!url || !url.trim()) return null;
        const regex = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/(?:[^\/\n\s]+\/\S+\/|(?:v|e(?:mbed)?)\/|\S*?[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
        const match = url.match(regex);
        return match ? match[1] : null;
    } catch (e) {
        return null;
    }
};

const intentSchema = {
    type: Type.OBJECT,
    properties: {
        music: { type: Type.OBJECT, properties: { platform: { type: Type.STRING }, query: { type: Type.STRING } } },
        youtube: { type: Type.OBJECT, properties: { query: { type: Type.STRING } } },
        call: { type: Type.OBJECT, properties: { number: { type: Type.STRING } } },
        website: { type: Type.OBJECT, properties: { url: { type: Type.STRING } } },
        map: { type: Type.OBJECT, properties: { query: { type: Type.STRING } } },
        openApp: { type: Type.OBJECT, properties: { appName: { type: Type.STRING } } },
        webSearch: { type: Type.OBJECT, properties: { query: { type: Type.STRING } } },
        generalResponse: { type: Type.STRING },
    },
};

const getAssistantResponse = async (prompt, attachedFile) => {
  try {
    const parts = [{ text: prompt }];
    if (attachedFile) {
        const imagePart = await fileToGenerativePart(attachedFile);
        parts.push(imagePart);
    }

    const systemInstruction = `You are a powerful and helpful multipurpose assistant.
Analyze the user's prompt and determine their primary intent. Your response must be in JSON format conforming to the provided schema.
Based on the intent, populate ONLY ONE of the fields in the JSON. All other fields must be null.

IMPORTANT RULE: If a user asks to play something and mentions 'YouTube', you MUST use the 'youtube' intent.
IMPORTANT RULE: When a user's request could be both an app and a website (e.g., "open facebook"), you MUST prioritize the 'openApp' intent.

Here are the intents:
- youtube: User wants to watch a video on YouTube. Prioritize this if 'youtube' is mentioned in a media request.
- music: User wants to play music on a platform OTHER THAN YouTube.
- openApp: User wants to open a native application on their device. Prioritize this over 'website' for ambiguous names.
- website: User wants to open a specific website. Use for clear domain names (e.g., 'espn.com').
- call: User wants to make a phone call.
- map: User wants to find a location or directions.
- webSearch: Use this for any question that requires up-to-date, real-time, or factual information (e.g., "Who won the last Super Bowl?", "What is the capital of France?", "What is the weather like?"). Also use for explicit search commands like "google...".
- generalResponse: Use this to answer general knowledge questions that do not require real-time data (e.g., "Why is the sky blue?", "Tell me a joke"). It is also used for simple greetings, conversation, or when analyzing an attached image.`;
    
    const intentResponse = await ai.models.generateContent({
        model: intentDetectionModel,
        contents: { role: 'user', parts },
        config: {
            systemInstruction: systemInstruction,
            responseMimeType: "application/json",
            responseSchema: intentSchema,
        }
    });

    const intentJsonText = intentResponse.text.trim();
    const intentData = JSON.parse(intentJsonText);

    const musicData = intentData.music;
    if (musicData && musicData.query && musicData.query.toLowerCase() !== 'null' && musicData.platform && musicData.platform.toLowerCase() !== 'null') {
        const { platform, query } = musicData;
        
        if (platform.toLowerCase().includes('spotify')) {
            const spotifyUri = `spotify:search:${encodeURIComponent(query)}`;
            return { text: `Playing "${query}" on Spotify.`, actions: [{ label: `Play on Spotify`, url: spotifyUri }] };
        }

        const url = `https://www.google.com/search?q=${encodeURIComponent(`play ${query} on ${platform}`)}`;
        return { text: `Playing "${query}" on ${platform}.`, actions: [{ label: `Play on ${platform}`, url }] };
    } else if (intentData.youtube && intentData.youtube.query && intentData.youtube.query.toLowerCase() !== 'null') {
        const { query } = intentData.youtube;
        try {
            const searchPrompt = `Search for a YouTube video about "${query}". Return ONLY the full raw URL of the top video result, like "https://www.youtube.com/watch?v=...". Do not add any other text.`;
            const videoSearchResponse = await ai.models.generateContent({
                model: searchModel,
                contents: { role: 'user', parts: [{ text: searchPrompt }] },
                config: { tools: [{ googleSearch: {} }] },
            });

            const videoUrl = videoSearchResponse.text.trim();
            const videoId = getYouTubeVideoId(videoUrl);

            if (videoId) {
                return { text: `Here is the video for "${query}".`, youtubeVideoId: videoId, actions: [{ label: 'Watch on YouTube Website', url: `https://www.youtube.com/watch?v=${videoId}` }] };
            } else {
                const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
                return { text: `I couldn't find a specific video to play, but here are the search results for "${query}".`, actions: [{ label: 'Search on YouTube', url: searchUrl }] };
            }

        } catch (error) {
            console.error("Error fetching YouTube video:", error);
            const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
            return { text: `I had trouble finding a specific video, but you can see the search results here.`, actions: [{ label: 'Search on YouTube', url: searchUrl }] };
        }
    } else if (intentData.call && intentData.call.number && intentData.call.number.toLowerCase() !== 'null') {
        const { number } = intentData.call;
        const sanitizedNumber = number.replace(/\s/g, '');
        return { text: `Calling ${number}.`, actions: [{ label: `Call ${number}`, url: `tel:${sanitizedNumber}` }] };
    } else if (intentData.website && intentData.website.url && intentData.website.url.toLowerCase() !== 'null') {
        let { url } = intentData.website;
        if (!url.startsWith('http')) url = `https://${url}`;
        let hostname = 'the website';
        try { hostname = new URL(url).hostname; } catch (e) { console.warn('Could not parse URL for label:', url); }
        return { text: `Opening ${hostname}.`, actions: [{ label: `Open ${hostname}`, url }] };
    } else if (intentData.map && intentData.map.query && intentData.map.query.toLowerCase() !== 'null') {
        const { query } = intentData.map;
        const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
        return { text: `Finding "${query}" on Google Maps.`, actions: [{ label: 'Open in Google Maps', url }] };
    } else if (intentData.openApp && intentData.openApp.appName && intentData.openApp.appName.toLowerCase() !== 'null') {
        const { appName } = intentData.openApp;
        const normalizedAppName = appName.toLowerCase().trim();
        const scheme = knownAppSchemes[normalizedAppName];
        if (scheme) {
            return { text: `Opening ${appName}...`, actions: [{ label: `Open ${appName}`, url: scheme }] };
        } else {
            const url = `https://www.google.com/search?q=${encodeURIComponent(`open ${appName} app`)}`;
            return { text: `I can't open "${appName}" directly, but this link might help you find it.`, actions: [{ label: `Find ${appName}`, url }] };
        }
    } else if (intentData.webSearch && intentData.webSearch.query && intentData.webSearch.query.toLowerCase() !== 'null') {
        const { query } = intentData.webSearch;
        const searchResponse = await ai.models.generateContent({ model: searchModel, contents: { role: 'user', parts: [{ text: query }] }, config: { tools: [{ googleSearch: {} }] } });
        const responseText = searchResponse.text.trim();
        const groundingMetadata = searchResponse.candidates?.[0]?.groundingMetadata;
        const webSources = groundingMetadata?.groundingChunks?.filter(c => c.web?.uri).map(c => ({ uri: c.web.uri, title: c.web.title || c.web.uri })) || [];
        const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
        return { text: responseText || "Here are some search results for your query.", sources: webSources.length > 0 ? webSources : undefined, actions: [{ label: `Search Google for "${query}"`, url: searchUrl }] };
    } else if (intentData.generalResponse) {
        const responseText = intentData.generalResponse;
        if (responseText) {
            const query = prompt.trim();
            const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
            return { text: responseText, actions: [{ label: `Search Google for "${query}"`, url: searchUrl }] };
        }
    }
    
    // Fallback for malformed intents or missing parameters.
    console.warn("Falling back to web search due to unhandled intent:", intentData);
    const query = prompt.trim();
    if (!query) return { text: "Sorry, I didn't understand that. Could you please rephrase?" };
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    return { text: `I wasn't sure how to handle that. Here are the Google search results.`, actions: [{ label: `Search Google for "${query}"`, url: searchUrl }] };

  } catch (error) {
      console.error("Error getting assistant response:", error);
      return { text: "Sorry, I encountered an error. Please try again." };
  }
};

// --- UI RENDERING & LOGIC ---

const scrollToBottom = () => {
    messagesEnd.scrollIntoView({ behavior: 'smooth' });
};

const renderMessages = () => {
    messageContainer.innerHTML = ''; // Clear existing messages
    messages.forEach(msg => {
        let messageHtml = '';
        if (msg.role === 'user') {
            messageHtml = `
                <div class="flex justify-end">
                    <div class="bg-blue-600 rounded-lg rounded-br-none p-3 max-w-lg text-white">
                        ${msg.imagePreview ? `<img src="${msg.imagePreview}" alt="User upload" class="rounded-md mb-2 max-h-48" />` : ''}
                        <p>${msg.text}</p>
                    </div>
                </div>`;
        } else { // 'model'
            const actionsHtml = msg.actions?.map(action => 
                `<a href="${action.url}" target="_blank" rel="noopener noreferrer" class="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-full text-sm transition-colors duration-200">${action.label}</a>`
            ).join('') || '';

            const sourcesHtml = msg.sources?.map((source, index) =>
                `<a href="${source.uri}" target="_blank" rel="noopener noreferrer" class="text-blue-400 hover:text-blue-300 text-sm truncate" title="${source.uri}">${index + 1}. ${source.title}</a>`
            ).join('') || '';
            
            const youtubeHtml = msg.youtubeVideoId ? `
                <div class="mt-3 aspect-video">
                    <iframe class="w-full h-full rounded-md" src="https://www.youtube.com/embed/${msg.youtubeVideoId}?autoplay=1" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
                </div>` : '';

            messageContainer.insertAdjacentHTML('beforeend', `
                <div class="flex justify-start">
                    <div class="bg-slate-700 rounded-lg rounded-bl-none p-3 max-w-lg text-gray-100">
                        ${msg.isLoading ? `
                            <div class="flex items-center space-x-2">
                                <div class="w-2 h-2 rounded-full bg-blue-400 animate-pulse" style="animation-delay: 0s"></div>
                                <div class="w-2 h-2 rounded-full bg-blue-400 animate-pulse" style="animation-delay: 0.2s"></div>
                                <div class="w-2 h-2 rounded-full bg-blue-400 animate-pulse" style="animation-delay: 0.4s"></div>
                            </div>` : `
                            <p class="whitespace-pre-wrap">${msg.text}</p>
                            ${youtubeHtml}
                            ${msg.actions ? `<div class="mt-3 flex flex-wrap gap-2">${actionsHtml}</div>` : ''}
                            ${msg.sources ? `<div class="mt-4 border-t border-slate-600 pt-3"><h4 class="text-xs font-semibold text-gray-400 mb-2">Sources:</h4><div class="flex flex-col space-y-2">${sourcesHtml}</div></div>` : ''}
                        `}
                    </div>
                </div>`);
        }
         if(messageHtml) messageContainer.insertAdjacentHTML('beforeend', messageHtml);
    });
    scrollToBottom();
};

const updateUIState = () => {
    const isDisabled = isLoading;
    inputField.disabled = isDisabled;
    sendButton.disabled = isDisabled || !inputField.value.trim();
    micButton.disabled = isDisabled;
    attachFileButton.disabled = isDisabled;
    
    micButton.innerHTML = Icons.Microphone(isListening);
    inputField.placeholder = isListening ? 'Listening...' : 'Ask me anything...';
    ttsToggleButton.innerHTML = isTtsEnabled ? Icons.SpeakerOn : Icons.SpeakerOff;
    
    if(imagePreviewUrl) {
        imagePreview.src = imagePreviewUrl;
        imagePreviewContainer.classList.remove('hidden');
    } else {
        imagePreviewContainer.classList.add('hidden');
    }
};

const speak = (text) => {
    if (!isTtsEnabled || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
};

const handleSend = async (voiceInput) => {
    const currentInput = voiceInput || inputField.value;
    if (!currentInput.trim() && !attachedFile) return;

    isLoading = true;
    updateUIState();

    const userMessage = { id: Date.now().toString(), role: 'user', text: currentInput, imagePreview: imagePreviewUrl || undefined };
    
    messages.push(userMessage);
    messages.push({ id: 'loading', role: 'model', text: '', isLoading: true });
    renderMessages();

    const response = await getAssistantResponse(currentInput, attachedFile);
    
    inputField.value = '';
    attachedFile = null;
    imagePreviewUrl = '';
    fileInput.value = '';

    if (response.actions && response.actions.length > 0 && !response.youtubeVideoId) {
        window.open(response.actions[0].url, '_blank');
    }

    const modelMessage = { id: Date.now().toString() + '-model', role: 'model', ...response };
    speak(modelMessage.text);

    messages = messages.filter(m => m.id !== 'loading');
    messages.push(modelMessage);
    
    isLoading = false;
    renderMessages();
    updateUIState();
};

const setupSpeechRecognition = () => {
    const SpeechRecognitionImpl = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionImpl) return;
    recognition = new SpeechRecognitionImpl();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => { isListening = true; updateUIState(); };
    recognition.onend = () => { isListening = false; updateUIState(); };
    recognition.onerror = (event) => { console.error('Speech recognition error:', event.error); isListening = false; updateUIState(); };
    
    recognition.onresult = (event) => {
        const transcript = Array.from(event.results).map(r => r[0].transcript).join('');
        inputField.value = transcript;
        if (event.results[0].isFinal) {
           handleSend(transcript);
        }
    };
};

// --- INITIALIZATION & EVENT LISTENERS ---
const initializeApp = () => {
    inputForm.addEventListener('submit', (e) => { e.preventDefault(); handleSend(); });
    micButton.addEventListener('click', () => isListening ? recognition?.stop() : recognition?.start());
    attachFileButton.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
            attachedFile = e.target.files[0];
            imagePreviewUrl = URL.createObjectURL(attachedFile);
            inputField.value = inputField.value ? `${inputField.value} (see attached image)` : 'Describe this image.';
            updateUIState();
        }
    });
    removeImageButton.addEventListener('click', () => { attachedFile = null; imagePreviewUrl = ''; fileInput.value = ''; updateUIState(); });
    ttsToggleButton.addEventListener('click', () => { isTtsEnabled = !isTtsEnabled; updateUIState(); });
    inputField.addEventListener('input', updateUIState);
    setupSpeechRecognition();
    updateUIState();
};

initializeApp();
