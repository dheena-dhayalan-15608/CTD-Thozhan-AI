/* The words on the page, in English and Tamil. Use t("name") in a template. Amen's own replies are not here:
   the model writes them in the language the learner uses. */
import { ref } from "vue";

const EN = {
  brand: "CTD Thozhan AI", newChat: "New chat", newProject: "New project", projects: "Projects", projectWhat: "A project keeps chats on one topic together.", projectName: "Project name", projectExample: "For example, Class 10 Science", create: "Create",
  chatIn: "New chat in {name}", projectOptions: "Options for project {name}", projectEmpty: "No chats here yet.", moveTo: "Move to a project", noProject: "No project", leaveProject: "Leave", deleteProject: "Delete this project?", deleteProjectText: "“{name}” will be deleted. Its chats stay in your list.", doodles: "Drawings in the background",
  chats: "Your chats", noChats: "Your chats will appear here.", search: "Search chats", noMatch: "No chat matches that.",
  today: "Today", yesterday: "Yesterday", week: "Last 7 days", older: "Older",
  openMenu: "Open the menu", closeMenu: "Close the menu", chatOptions: "Options for {title}", rename: "Rename", remove: "Delete",
  hello: "Vanakkam", helloName: "Vanakkam, {name}", ask: "What are you learning today?",
  placeholder: "Ask Amen anything you are learning", placeholderReply: "Reply to Amen", send: "Send", stop: "Stop", caution: "Amen is an AI and can make mistakes. Check anything important.",
  tooLong: "{n} characters over the limit", left: "{n} questions left today", leftOne: "1 question left today", leftNone: "That was today's last question.",
  mode: "How should Amen help?", m_answer: "Just answer", m_simple: "Explain simply", m_guide: "Guide me with hints", m_quiz: "Quiz me", m_debug: "Fix my code",
  d_answer: "A clear, direct answer", d_simple: "For when the topic is brand new", d_guide: "Small hints, so you solve it yourself", d_quiz: "One question at a time, with a score", d_debug: "Paste your code and the error",
  ageTitle: "Before you start", ageAi: "Amen is an AI, a computer program. It is not a person, and it can be wrong.", agePrivate: "Do not tell Amen your full name, address, school, phone number or passwords.", ageAsk: "How old are you?", ageMinor: "Under 18", ageAdult: "18 or over",
  readMore: "Read more:", safeUse: "Using Amen safely", privacy: "Privacy", ageGroup: "Your age group", ageIsAdult: "You said you are 18 or over.", ageSwitch: "I am under 18", ageIsMinor: "You said you are under 18, so Amen does not search the web and your chats stay only in this browser. If you are 18 or over, clear this site's data in your browser and answer again.",
  onDevice: "On this device", onDeviceText: "Your chats are kept only in this browser. Anyone who uses this browser can read them.",
  report: "Report", reportWhy: "What is wrong with this answer?", r_wrong: "It is wrong", r_unsafe: "It is not suitable for students", r_upset: "It upset me or made me uncomfortable", r_other: "Something else", reportNote: "This sends the question and the answer to CTD, without your name.", reportSend: "Send the report", reportSent: "Thank you. CTD has your report.", reportFailed: "The report could not be sent. Try again, or write to", upsetHelp: "If something is worrying you, talk to an adult you trust, or call Childline:",
  help_distress: "I am glad you told me. You do not have to face this alone.", help_abuse: "I am glad you told me. It is not your fault.",
  helpAdult: "You can call these numbers now. Please also tell an adult you trust, and stay near them if you can. If you are in danger right now, call 112.", mine: "My chats",
  line_14416: "Tele-MANAS: free support, day and night", line_1098: "Childline: help for anyone under 18", line_112: "Emergency: police, ambulance, fire",
  helpUnsure: "If something is wrong, or you do not feel safe, these people can help you now:",
  e_not_checked: "Amen could not check this message just now, so it was not answered. Please try again.",
  you: "You said", amen: "Amen", thinking: "Amen is thinking",
  think_answer: "Amen is thinking", think_simple: "Looking for an everyday example", think_guide: "Choosing a good hint", think_quiz: "Preparing a question", think_debug: "Reading your code",
  think1: "Breaking it into small steps", think2: "Finding the simplest words", think3: "Still working on it, a little longer",
  searching: "Amen is searching the web", webSearch: "Search the web", webHint: "Amen also searches by itself when a question needs today's facts", fromWeb: "From the web", writing: "Writing…", copy: "Copy", copied: "Copied", retry: "Try again", edit: "Edit", save: "Send again", cancel: "Cancel",
  stopped: "You stopped this answer.", cut: "This answer is unfinished.", more: "Continue",
  related: "Related CTD lessons", lessonFrom: "From {course}", lessonWhole: "Open the full lesson", lessonSoon: "The full lesson opens with CTD's Niral Stack on 25 June 2027.", lessonNote: "These are the notes Amen was given with your question.",
  lines: "{n} lines", openCode: "Open {name}", closePanel: "Close the panel", download: "Download", kalam: "Run in Code Kalam", code: "Code",
  e_busy: "Amen's free allowance is used up for the moment. Wait a minute, then try again.", e_slow: "Amen took too long to answer. Please try again.", e_model_down: "Amen could not answer just now. Please try again.", e_declined: "Amen cannot help with that. Ask about something you are learning.", e_empty: "Amen had no answer to that. Try asking it another way.",
  e_offline: "Amen could not be reached. Check your connection, then try again.", e_not_ready: "Amen is not connected yet. Please come back soon.", e_server: "Something went wrong. Please try again.", e_too_long: "That message is too long. Shorten it and send it again.",
  e_limit_guest: "You have used today's free questions. Sign in for more, or come back tomorrow.", e_limit_member: "You have used today's free questions. Come back tomorrow.", e_limit_total: "Amen has answered all it can for today. Please come back tomorrow.",
  notReady: "Amen is not connected yet, so it cannot answer questions. Please come back soon.", unreachable: "Amen cannot be reached right now.",
  signIn: "Sign in", signOut: "Sign out", account: "Account", guest: "Not signed in", signInWhy: "Sign in to keep your chats on every device and ask more questions each day.",
  createAccount: "Create an account", haveAccount: "I have an account", first: "First name", last: "Last name", lastHint: "If you use one name, enter it here too.", email: "Email address", emailHint: "We email you a link to set your password.", agree: "I am 18 or over, and I agree to my name, email address and chats being stored so that my account works.",
  creating: "Creating your account…", checkMail: "Check your email", checkMailText: "We sent a link to {email}. Use it to set your password, then sign in here.", signupClosed: "New accounts are not open yet, so no email was sent. You can use Amen without an account.", signupFailed: "The account could not be created. That address may already have one, so try signing in.", fillAll: "Fill in every box, with a full email address, and tick the box to agree.",
  noAccounts: "Accounts work only on the live site. Your chats are kept in this browser.", loadingBox: "Loading the sign-in box…",
  signedInAs: "Signed in as {name}", syncOk: "Your chats are saved to your account.", syncBusy: "Saving your chats…", syncBad: "Some chats are not saved to your account yet. They are safe in this browser, and saving is tried again after your next message.",
  importChats: "Add {n} chats from this browser to my account", deleteAll: "Delete all my chats", deleteAllSure: "This deletes every chat from your account and this browser. It cannot be undone.", deleteAccount: "To delete the account itself, write to",
  deleteOne: "Delete this chat?", deleteOneText: "“{title}” will be deleted. It cannot be undone.", deleteFailed: "The chats could not be deleted. Please try again.", newName: "Chat name", done: "Save", close: "Close",
  storageFull: "This browser has no room left for more chats. Delete some old ones.", loadingChat: "Opening the chat…", loadFailed: "This chat could not be opened. Check your connection, then choose it again.",
  about: "About Amen", aboutWhat: "Amen is the tutor inside CTD Thozhan AI. It answers in plain words, shows what each answer rests on, and says so when it is not sure.",
  aboutBase: "Amen is built on {base}, an open model made by others, with CTD's own teaching rules and lesson notes added. It runs at {host}.", aboutBaseMaker: "Amen is built on {base}, a model made by {maker}, with CTD's own teaching rules and lesson notes added.", aboutBaseUnknown: "Amen is built on a model made by others, with CTD's own teaching rules and lesson notes added.",
  aboutPrivacy: "What happens to what you type", aboutPrivacyText: "Your questions go to CTD's server on Zoho Catalyst and on to the company that runs the model. Do not type passwords, phone numbers or other private details. Without an account, chats stay only in this browser.", aboutPrivacyWeb: "When Amen searches the web, your question is also sent to Exa, the search service. The pages it finds are written by others, so open them to check.", aboutFree: "It is free. A daily limit keeps it available to everyone.",
  theme: "Light or dark", language: "தமிழ்", quizAnswer: "Answer {x}", scrollDown: "Go to the latest message"
};

const TA = {
  brand: "சி.டி.டி தோழன் AI", newChat: "புதிய உரையாடல்", newProject: "புதிய திட்டம்", projects: "திட்டங்கள்", projectWhat: "ஒரே தலைப்பிலான உரையாடல்களைத் திட்டம் ஒன்றாக வைத்திருக்கும்.", projectName: "திட்டத்தின் பெயர்", projectExample: "உதாரணம்: 10-ஆம் வகுப்பு அறிவியல்", create: "உருவாக்கு",
  chatIn: "{name}: புதிய உரையாடல்", projectOptions: "{name} திட்டம்: விருப்பங்கள்", projectEmpty: "இங்கே இன்னும் உரையாடல் இல்லை.", moveTo: "திட்டத்துக்கு நகர்த்து", noProject: "திட்டம் எதுவும் இல்லை", leaveProject: "வெளியேறு", deleteProject: "இந்தத் திட்டத்தை நீக்கவா?", deleteProjectText: "“{name}” நீக்கப்படும். அதன் உரையாடல்கள் உங்கள் பட்டியலில் இருக்கும்.", doodles: "பின்னணி ஓவியங்கள்",
  chats: "உங்கள் உரையாடல்கள்", noChats: "உங்கள் உரையாடல்கள் இங்கே தோன்றும்.", search: "உரையாடல்களில் தேடு", noMatch: "பொருந்தும் உரையாடல் இல்லை.",
  today: "இன்று", yesterday: "நேற்று", week: "கடந்த 7 நாட்கள்", older: "பழையவை",
  openMenu: "மெனுவைத் திற", closeMenu: "மெனுவை மூடு", chatOptions: "{title}: விருப்பங்கள்", rename: "பெயர் மாற்று", remove: "நீக்கு",
  hello: "வணக்கம்", helloName: "வணக்கம், {name}", ask: "இன்று என்ன கற்கிறீர்கள்?",
  placeholder: "நீங்கள் கற்கும் எதையும் Amen-இடம் கேளுங்கள்", placeholderReply: "Amen-க்குப் பதில் எழுதுங்கள்", send: "அனுப்பு", stop: "நிறுத்து", caution: "Amen ஒரு AI; அது தவறு செய்யலாம். முக்கியமானவற்றைச் சரிபார்க்கவும்.",
  tooLong: "வரம்பை விட {n} எழுத்துகள் அதிகம்", left: "இன்று இன்னும் {n} கேள்விகள் கேட்கலாம்", leftOne: "இன்று இன்னும் 1 கேள்வி கேட்கலாம்", leftNone: "இன்றைய கடைசிக் கேள்வி இதுதான்.",
  mode: "Amen எப்படி உதவ வேண்டும்?", m_answer: "நேரடிப் பதில்", m_simple: "எளிமையாக விளக்கு", m_guide: "குறிப்பு கொடுத்து வழிகாட்டு", m_quiz: "வினாடி வினா", m_debug: "என் குறியீட்டைச் சரிசெய்",
  d_answer: "தெளிவான, நேரடியான பதில்", d_simple: "தலைப்பு முற்றிலும் புதியது என்றால்", d_guide: "நீங்களே தீர்க்கச் சிறு குறிப்புகள்", d_quiz: "ஒரு நேரத்தில் ஒரு கேள்வி, மதிப்பெண்ணுடன்", d_debug: "குறியீட்டையும் பிழைச் செய்தியையும் ஒட்டுங்கள்",
  ageTitle: "தொடங்கும் முன்", ageAi: "Amen ஒரு AI, அதாவது ஒரு கணினி நிரல். அது ஒரு மனிதர் அல்ல; அது தவறாகவும் சொல்லலாம்.", agePrivate: "உங்கள் முழுப் பெயர், முகவரி, பள்ளி, தொலைபேசி எண், கடவுச்சொல் ஆகியவற்றை Amen-இடம் சொல்ல வேண்டாம்.", ageAsk: "உங்கள் வயது என்ன?", ageMinor: "18-க்குக் கீழ்", ageAdult: "18 அல்லது அதற்கு மேல்",
  readMore: "மேலும் படிக்க:", safeUse: "Amen-ஐப் பாதுகாப்பாகப் பயன்படுத்துதல்", privacy: "தனியுரிமை", ageGroup: "உங்கள் வயதுப் பிரிவு", ageIsAdult: "உங்கள் வயது 18 அல்லது அதற்கு மேல் என்று சொன்னீர்கள்.", ageSwitch: "என் வயது 18-க்குக் கீழ்", ageIsMinor: "உங்கள் வயது 18-க்குக் கீழ் என்று சொன்னீர்கள். அதனால் Amen இணையத்தில் தேடாது; உரையாடல்கள் இந்த உலாவியில் மட்டுமே இருக்கும். உங்கள் வயது 18 அல்லது அதற்கு மேல் என்றால், உலாவியில் இந்தத் தளத்தின் தரவை நீக்கி மீண்டும் பதிலளியுங்கள்.",
  onDevice: "இந்தச் சாதனத்தில்", onDeviceText: "உங்கள் உரையாடல்கள் இந்த உலாவியில் மட்டுமே உள்ளன. இந்த உலாவியைப் பயன்படுத்தும் யாரும் அவற்றைப் படிக்கலாம்.",
  report: "புகாரளி", reportWhy: "இந்தப் பதிலில் என்ன தவறு?", r_wrong: "பதில் தவறானது", r_unsafe: "மாணவர்களுக்கு ஏற்றதல்ல", r_upset: "என்னை வருத்தியது அல்லது சங்கடப்படுத்தியது", r_other: "வேறு ஏதோ", reportNote: "கேள்வியும் பதிலும் CTD-க்கு அனுப்பப்படும்; உங்கள் பெயர் அனுப்பப்படாது.", reportSend: "புகாரை அனுப்பு", reportSent: "நன்றி. உங்கள் புகார் CTD-க்குக் கிடைத்தது.", reportFailed: "புகாரை அனுப்ப முடியவில்லை. மீண்டும் முயலுங்கள், அல்லது எழுதுங்கள்:", upsetHelp: "ஏதாவது கவலை இருந்தால், நம்பிக்கையான பெரியவரிடம் பேசுங்கள், அல்லது Childline-ஐ அழையுங்கள்:",
  help_distress: "நீங்கள் இதைச் சொன்னது நல்லது. இதைத் தனியாகச் சமாளிக்க வேண்டியதில்லை.", help_abuse: "நீங்கள் இதைச் சொன்னது நல்லது. இது உங்கள் தவறு அல்ல.",
  helpAdult: "இந்த எண்களை இப்போதே அழைக்கலாம். நம்பிக்கையான பெரியவர் ஒருவரிடமும் சொல்லுங்கள்; முடிந்தால் அவருடன் இருங்கள். இப்போது ஆபத்தில் இருந்தால் 112-ஐ அழையுங்கள்.", mine: "உரையாடல்",
  line_14416: "Tele-MANAS: இலவச மனநல ஆதரவு, இரவும் பகலும்", line_1098: "Childline: 18 வயதுக்குக் கீழ் உள்ளவர்களுக்கு உதவி", line_112: "அவசர உதவி: காவல்துறை, ஆம்புலன்ஸ், தீயணைப்பு",
  helpUnsure: "ஏதேனும் பிரச்சினை இருந்தால், அல்லது பாதுகாப்பாக உணரவில்லை என்றால், இவர்கள் இப்போதே உதவுவார்கள்:",
  e_not_checked: "இந்தச் செய்தியை இப்போது சரிபார்க்க முடியவில்லை, அதனால் பதிலளிக்கவில்லை. மீண்டும் முயலுங்கள்.",
  you: "நீங்கள் கேட்டது", amen: "Amen", thinking: "Amen யோசிக்கிறது",
  think_answer: "Amen யோசிக்கிறது", think_simple: "அன்றாட உதாரணம் ஒன்றைத் தேடுகிறது", think_guide: "நல்ல குறிப்பு ஒன்றைத் தேர்ந்தெடுக்கிறது", think_quiz: "ஒரு கேள்வியைத் தயாரிக்கிறது", think_debug: "உங்கள் code-ஐப் படிக்கிறது",
  think1: "சின்னச் சின்ன படிகளாகப் பிரிக்கிறது", think2: "எளிய வார்த்தைகளைத் தேடுகிறது", think3: "இன்னும் கொஞ்ச நேரம் ஆகும்",
  searching: "Amen இணையத்தில் தேடுகிறது", webSearch: "இணையத்தில் தேடு", webHint: "இன்றைய தகவல் தேவைப்படும் கேள்விகளுக்கு Amen தானாகவே தேடும்", fromWeb: "இணையத்திலிருந்து", writing: "எழுதுகிறது…", copy: "நகலெடு", copied: "நகலெடுத்தது", retry: "மீண்டும் முயல்", edit: "திருத்து", save: "மீண்டும் அனுப்பு", cancel: "வேண்டாம்",
  stopped: "இந்தப் பதிலை நிறுத்திவிட்டீர்கள்.", cut: "இந்தப் பதில் முடியவில்லை.", more: "தொடர்",
  related: "தொடர்புடைய CTD பாடங்கள்", lessonFrom: "பாடநெறி: {course}", lessonWhole: "முழுப் பாடத்தைத் திற", lessonSoon: "முழுப் பாடம் சி.டி.டி-யின் நிரல் ஸ்டாக்கில் 25 ஜூன் 2027 அன்று திறக்கும்.", lessonNote: "உங்கள் கேள்வியுடன் Amen-க்குக் கொடுக்கப்பட்ட குறிப்புகள் இவை.",
  lines: "{n} வரிகள்", openCode: "{name} கோப்பைத் திற", closePanel: "பலகத்தை மூடு", download: "பதிவிறக்கு", kalam: "Code Kalam-இல் இயக்கு", code: "குறியீடு",
  e_busy: "Amen-இன் இலவச அளவு இப்போதைக்கு முடிந்தது. ஒரு நிமிடம் கழித்து மீண்டும் முயலுங்கள்.", e_slow: "Amen பதிலளிக்க அதிக நேரம் எடுத்தது. மீண்டும் முயலுங்கள்.", e_model_down: "Amen-ஆல் இப்போது பதிலளிக்க முடியவில்லை. மீண்டும் முயலுங்கள்.", e_declined: "இதற்கு Amen உதவ முடியாது. நீங்கள் கற்கும் ஒன்றைப் பற்றிக் கேளுங்கள்.", e_empty: "Amen-இடம் இதற்குப் பதில் இல்லை. வேறு விதமாகக் கேளுங்கள்.",
  e_offline: "Amen-ஐ அடைய முடியவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயலுங்கள்.", e_not_ready: "Amen இன்னும் இணைக்கப்படவில்லை. விரைவில் மீண்டும் வாருங்கள்.", e_server: "ஏதோ தவறு நடந்தது. மீண்டும் முயலுங்கள்.", e_too_long: "செய்தி மிக நீளமானது. சுருக்கி மீண்டும் அனுப்புங்கள்.",
  e_limit_guest: "இன்றைய இலவசக் கேள்விகள் முடிந்தன. மேலும் கேட்க உள்நுழையுங்கள், அல்லது நாளை வாருங்கள்.", e_limit_member: "இன்றைய இலவசக் கேள்விகள் முடிந்தன. நாளை வாருங்கள்.", e_limit_total: "இன்றைக்கு Amen பதிலளிக்கக்கூடிய அளவு முடிந்தது. நாளை வாருங்கள்.",
  notReady: "Amen இன்னும் இணைக்கப்படவில்லை, அதனால் பதிலளிக்க முடியாது. விரைவில் மீண்டும் வாருங்கள்.", unreachable: "Amen-ஐ இப்போது அடைய முடியவில்லை.",
  signIn: "உள்நுழை", signOut: "வெளியேறு", account: "கணக்கு", guest: "உள்நுழையவில்லை", signInWhy: "உள்நுழைந்தால் உரையாடல்கள் எல்லாச் சாதனங்களிலும் இருக்கும்; தினமும் அதிகக் கேள்விகள் கேட்கலாம்.",
  createAccount: "கணக்கு தொடங்கு", haveAccount: "என்னிடம் கணக்கு உள்ளது", first: "முதல் பெயர்", last: "கடைசிப் பெயர்", lastHint: "ஒரே பெயர் என்றால் அதையே இங்கும் எழுதுங்கள்.", email: "மின்னஞ்சல் முகவரி", emailHint: "கடவுச்சொல் அமைக்க ஓர் இணைப்பை மின்னஞ்சலில் அனுப்புவோம்.", agree: "என் வயது 18 அல்லது அதற்கு மேல். கணக்கு இயங்க என் பெயர், மின்னஞ்சல் முகவரி, உரையாடல்கள் சேமிக்கப்படுவதற்கு ஒப்புக்கொள்கிறேன்.",
  creating: "கணக்கு உருவாகிறது…", checkMail: "மின்னஞ்சலைப் பாருங்கள்", checkMailText: "{email} முகவரிக்கு ஓர் இணைப்பு அனுப்பினோம். அதில் கடவுச்சொல்லை அமைத்து, இங்கே உள்நுழையுங்கள்.", signupClosed: "புதிய கணக்குகள் இன்னும் திறக்கப்படவில்லை, அதனால் மின்னஞ்சல் அனுப்பவில்லை. கணக்கு இல்லாமலும் Amen-ஐப் பயன்படுத்தலாம்.", signupFailed: "கணக்கை உருவாக்க முடியவில்லை. அந்த முகவரிக்கு ஏற்கெனவே கணக்கு இருக்கலாம்; உள்நுழைந்து பாருங்கள்.", fillAll: "எல்லாப் பெட்டிகளையும் நிரப்பி, முழு மின்னஞ்சல் முகவரி கொடுத்து, ஒப்புதல் பெட்டியைத் தேர்ந்தெடுங்கள்.",
  noAccounts: "கணக்குகள் நேரடித் தளத்தில் மட்டுமே இயங்கும். உங்கள் உரையாடல்கள் இந்த உலாவியில் இருக்கும்.", loadingBox: "உள்நுழைவுப் பெட்டி வருகிறது…",
  signedInAs: "{name} ஆக உள்நுழைந்துள்ளீர்கள்", syncOk: "உரையாடல்கள் உங்கள் கணக்கில் சேமிக்கப்பட்டுள்ளன.", syncBusy: "உரையாடல்கள் சேமிக்கப்படுகின்றன…", syncBad: "சில உரையாடல்கள் இன்னும் கணக்கில் சேமிக்கப்படவில்லை. அவை இந்த உலாவியில் பத்திரமாக உள்ளன; அடுத்த செய்திக்குப் பின் மீண்டும் முயலும்.",
  importChats: "இந்த உலாவியில் உள்ள {n} உரையாடல்களை என் கணக்கில் சேர்", deleteAll: "எல்லா உரையாடல்களையும் நீக்கு", deleteAllSure: "உங்கள் கணக்கிலும் இந்த உலாவியிலும் உள்ள எல்லா உரையாடல்களும் நீக்கப்படும். மீட்க முடியாது.", deleteAccount: "கணக்கையே நீக்க, எழுதுங்கள்:",
  deleteOne: "இந்த உரையாடலை நீக்கவா?", deleteOneText: "“{title}” நீக்கப்படும். மீட்க முடியாது.", deleteFailed: "உரையாடல்களை நீக்க முடியவில்லை. மீண்டும் முயலுங்கள்.", newName: "உரையாடலின் பெயர்", done: "சேமி", close: "மூடு",
  storageFull: "இந்த உலாவியில் இடம் இல்லை. பழைய உரையாடல்கள் சிலவற்றை நீக்குங்கள்.", loadingChat: "உரையாடல் திறக்கிறது…", loadFailed: "உரையாடலைத் திறக்க முடியவில்லை. இணைப்பைச் சரிபார்த்து மீண்டும் தேர்ந்தெடுங்கள்.",
  about: "Amen பற்றி", aboutWhat: "Amen என்பது சி.டி.டி தோழன் AI-இன் ஆசிரியர். எளிய சொற்களில் பதிலளிக்கும், பதில் எதை அடிப்படையாகக் கொண்டது என்று காட்டும், உறுதியாகத் தெரியாவிட்டால் அதையும் சொல்லும்.",
  aboutBase: "Amen, மற்றவர்கள் உருவாக்கிய {base} என்ற open model மீது கட்டப்பட்டது; அதில் CTD-யின் கற்பித்தல் விதிகளும் பாடக் குறிப்புகளும் சேர்க்கப்பட்டுள்ளன. இது {host}-இல் இயங்குகிறது.", aboutBaseMaker: "Amen, {maker} உருவாக்கிய {base} என்ற model மீது கட்டப்பட்டது; அதில் CTD-யின் கற்பித்தல் விதிகளும் பாடக் குறிப்புகளும் சேர்க்கப்பட்டுள்ளன.", aboutBaseUnknown: "Amen, மற்றவர்கள் உருவாக்கிய ஒரு model மீது கட்டப்பட்டது; அதில் CTD-யின் கற்பித்தல் விதிகளும் பாடக் குறிப்புகளும் சேர்க்கப்பட்டுள்ளன.",
  aboutPrivacy: "நீங்கள் எழுதுவது எங்கே செல்கிறது", aboutPrivacyText: "உங்கள் கேள்விகள் Zoho Catalyst-இல் உள்ள CTD-யின் server-க்கும், அங்கிருந்து model-ஐ இயக்கும் நிறுவனத்துக்கும் செல்கின்றன. கடவுச்சொல், தொலைபேசி எண் போன்ற தனிப்பட்ட விவரங்களை எழுத வேண்டாம். கணக்கு இல்லாமல் பேசினால், உரையாடல்கள் இந்த உலாவியில் மட்டுமே இருக்கும்.", aboutPrivacyWeb: "Amen இணையத்தில் தேடும்போது, உங்கள் கேள்வி Exa என்ற தேடல் சேவைக்கும் செல்கிறது. கிடைக்கும் பக்கங்கள் மற்றவர்கள் எழுதியவை; அவற்றைத் திறந்து சரிபார்க்கவும்.", aboutFree: "இது இலவசம். எல்லோருக்கும் கிடைக்க, தினசரி வரம்பு உள்ளது.",
  theme: "வெளிச்சம் அல்லது இருள்", language: "English", quizAnswer: "விடை {x}", scrollDown: "கடைசிச் செய்திக்குச் செல்"
};

const lang = ref("en");
export const setLang = l => { lang.value = l; };
export function t(key, vars) {
  let s = (lang.value === "ta" && TA[key]) || EN[key] || key;
  if (vars) for (const k in vars) s = s.replace("{" + k + "}", () => vars[k]);
  return s;
}
export const missingTamil = () => Object.keys(EN).filter(k => !TA[k]);
