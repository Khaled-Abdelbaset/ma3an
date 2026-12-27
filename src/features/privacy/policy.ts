import type { Language } from '@/i18n/types';

/**
 * The text of docs/PRIVACY_POLICY.md, shown inside the app (MA3-172). The text is copied word for
 * word, minus the markdown; `policy.test.ts` fails when this file and the document drift apart, so
 * change both together. The document is still a draft: its date and contact are placeholders, and
 * the screen says so instead of hiding it.
 */
export type PolicySection = { heading?: string; items: string[] };

export type PolicyText = { title: string; sections: PolicySection[] };

export const POLICY: Record<Language, PolicyText> = {
  en: {
    title: 'Ma3an privacy policy',
    sections: [
      {
        heading: 'What we collect',
        items: [
          'Account data: your email address and display name, or the name and email from your Google account if you sign in with Google.',
          'What you create: spaces, habits, sections, nicknames you give other members, your check-ins and counts, and a space background photo if you add one.',
          'Notification data: a push token for your device, so we can send you reminders and notify you about new habits.',
          "Private room (couple spaces only): the messages you send, stickers, your drawings on the shared board, your status and mood, your reactions to messages and moods, which messages you starred (only you can see that; your partner never does), photos you choose or take with the camera, and voice notes or short sounds you record or choose from your phone, with the names you give them. A little sound you make for your Room stays there for both of you until you delete it, or until the Room or your account is deleted. A copy your partner's phone has already saved stays on it. Scheduled messages are stored until they are delivered, and then kept in the scheduled messages list, which both of you can read. Pings (thinking of you, nudges and habit reminders): which kind, when, and to whom, also used to limit how many can be sent.",
          'We do not collect your location.',
        ],
      },
      {
        heading: 'Who can see it',
        items: [
          "Members of a space can see the space, its habits, and each member's name, check-ins and the time they finished.",
          'In a couple space, only the two of you can see its messages, status, mood, photos, voice notes and sounds.',
          'In your Room, whoever sent a voice note can see when the other first played it, also when read receipts are off.',
          "A notification about your Room shows your partner's name, or the nickname you gave them while it is not encrypted, and what arrived (such as a new message, a photo or a voice note), never the text of a message, the mood or the emoji of a reaction.",
          'Once both of your phones have this version, new messages (also scheduled and secret ones), photos, voice notes and sounds in your Room are end-to-end encrypted: our servers cannot read them. We can still see who sent them, when, what kind they are and how big, when they were read, and which were starred, pinned or replied to. Messages sent before this version can still be read by our servers. Once your Room has switched to encryption, which happens after you have both updated and one of you agreed to share the Room key, the special dates, drawings, moods, reactions, Room nicknames, Room name and date lock question you save are end-to-end encrypted too; we still see who saved them and when. Ones saved before the switch stay readable by our servers until they are converted. Your account details, pings and everything in Tasks are not end-to-end encrypted. Each phone makes its own encryption key: the private part stays on the phone and we store only the public part. The words, voice recording or chosen sticker of a secret message are removed from the server after they are viewed or played, or when the sender takes it back before that; one that is never opened stays until then. The sticker picture itself stays in your sticker panel like any other. We keep who sent it and when it was opened, and both of you can see that. Another phone can still photograph a screen.',
          "Memory Tree (in your Room): the titles, notes and photos of the memories and letters you add are end-to-end encrypted with your Room key, so our servers cannot read them. We can see who added each one, what kind it is, its day, the size of its photo, and when it was added or changed. Our server gives your partner a letter's words and photo only once its day has come. Only the person who added a memory can change or delete it. It stays on our servers until then, or until the Room or that account is deleted. Your phone keeps a copy of what you have opened, and your backup includes that copy. A deleted memory leaves your partner's phone the next time they open the tree.",
          'Our Monthly Moment (in your Room): the title, the notes, moments, daily faces, thank-you and letter lines, promises, photos and voice notes are end-to-end encrypted with your Room key, so our servers cannot read them. We can see who added each one, on which day, whether it is a face, a thank-you, a letter or a picture, whether you chose to share it, when it was shown, the size of its file, the day of your sit-down, and whose promise it is and whether it is done. Our server does not give your partner anything of yours until it is shown at a Monthly Moment, or, for what you chose to share, until that Monthly Moment ends; a letter waits for the next one. What you keep private and never show is never given to them. Once shown it cannot be taken back. It stays on our servers until the Room or your account is deleted.',
          'A nickname you give someone is private: only you can see it, except in a couple space, where the person it is for can see it too. Only you can change it.',
          'We do not sell your data and we do not show ads.',
        ],
      },
      {
        heading: 'Where it is stored and who processes it',
        items: [
          'Supabase stores your account and app data (region: Europe, Frankfurt).',
          'Google processes sign-in if you choose "Continue with Google".',
          'If you turn on backup, Google Drive stores a locked copy of your Room in a hidden folder of your own Google account.',
          'Expo and Google Firebase Cloud Messaging deliver push notifications.',
          'Data is sent over encrypted connections.',
          "Your phone keeps a copy of your Room's chat, photos, voice notes and your own sounds, so they open without internet. It is in the app's private storage and is not separately encrypted there. It is removed when you sign out, leave the Room or sign in with another account.",
          'Our servers still keep what you send after your phones have saved it (locked, where it is end-to-end encrypted), until it is deleted. Removing it automatically after delivery is not switched on.',
          'When you send a link, your phone may visit that website to make a small preview, so the website sees that request. The phone that receives it does not visit the website for the preview.',
          'Photo stickers are cut out on your phone with Google ML Kit, and the original photo is not uploaded. ML Kit sends Google performance and usage metrics (device model, app version, an identifier of this installation, processing time and errors), not your photos.',
          'The online sticker library (Animated Noto Emoji) is downloaded from Google, GitHub and jsDelivr servers, not from ours. When you open the library, or when a sticker from it is shown for the first time, those servers see your IP address, and Google sees which sticker picture was asked for, on your phone and on your partner’s. Words you type in the sticker search stay on your phone. Stickers already downloaded are kept on your phone. A sticker you only received in a secret message is not saved, but fetching it still tells Google which picture it was.',
        ],
      },
      {
        heading: 'Your choices',
        items: [
          'You can change your name and nicknames in the app and leave any space.',
          'You can ask for your account and data to be deleted by writing to the contact email above (the in-app deletion option is planned).',
          "You can turn notifications off in your phone's settings, and mute categories inside the app.",
          'You can delete a message for yourself, or delete your own for both of you within 15 minutes.',
          'You can edit your own text message within 15 minutes. The other person sees the new text marked as edited; the old text is not kept.',
          "Something you take back is removed from your partner's phone the next time their app updates the chat. Voice notes and sounds you remove, and what you sent before your account is deleted, may stay on your partner's phone if it already saved them.",
          'A message you write without internet is kept on your phone until it is sent, and is removed when you sign out or after seven days.',
          'Backup is optional. You can back up your Room to a hidden folder in your own Google Drive, locked with a password you choose, and restore it on a new phone with that password. We never receive the password or the backup. If you forget the password, nobody can open the backup. Automatic backup can be off, daily, weekly or monthly, over Wi-Fi only unless you change that. Android decides when it runs, and it may run only when you next open the app.',
          'The backup holds your chat messages, photos, voice notes, your own sounds and the encryption keys of your phone and Room. It never holds secret messages. Google can see its date, the number and size of its files, how many messages it has, the app version and internal numbers for your account and Room. What you delete leaves the backup at the next backup. It stays in your Drive until you delete it, also after you sign out or ask us to delete your account.',
          "For the Room's date lock we store your question (encrypted once the Room has switched) and a scrambled (hashed) form of the answer, or of a proof made from it, never the date itself. After a right answer your phone keeps the question, when it was last changed, and the time the Room locks again.",
          "Special dates you save in the Room (name, day, a time if you give one, reminder choices) are stored so both of you see them. A date you choose to show on home appears there without the Room's lock.",
          'When the in-app account deletion is released, it will also remove your messages, photos, voice notes and sounds, and you will be able to export your photos and messages first.',
          'We keep text messages until you delete them or delete the space or account. Voice notes may be removed earlier when storage is nearly full.',
          'We use no analytics or advertising SDK. We count actions such as pings and uploads only to limit abuse.',
        ],
      },
      {
        heading: 'Children',
        items: ['The app is not directed at children under 13.'],
      },
      {
        heading: 'Changes',
        items: ['We will update this page and its date when the policy changes.'],
      },
    ],
  },
  ar: {
    title: 'سياسة الخصوصية لتطبيق معًا',
    sections: [
      {
        items: [
          'ما نجمعه: بريدك الإلكتروني واسمك (أو الاسم والبريد من حساب Google)، وما تنشئه من مساحات وعادات وأقسام وإنجازات وعدّادات، وألقاب تضعها للأعضاء، وصورة خلفية المساحة إن أضفتها، ورمز الإشعارات لجهازك. وفي مساحة الزوجين: الرسائل والملصقات ورسوماتك على اللوحة المشتركة والحالة والمزاج وتفاعلاتكما على الرسائل والحالات والرسائل التي تميّزها بنجمة (لا يراها غيرك) والصور التي تختارها أو تلتقطها بالكاميرا والملاحظات الصوتية والأصوات القصيرة التي تسجّلها أو تختارها من هاتفك وأسماؤها (وتبقى لكما في الغرفة حتى يحذفها من صنعها، وما حفظه هاتف شريكك منها يبقى عليه)، والتنبيهات الخفيفة (نوعها ووقتها ومن استلمها، وتُستخدم أيضًا للحد من عددها). لا نجمع موقعك. وتُحفظ الرسائل المجدولة حتى تصل، ثم تبقى في قائمة الرسائل المجدولة التي يقرؤها كلاكما. أما الرسالة السرية فيُمسح كلامها أو تسجيلها الصوتي من الخادم بعد قراءتها أو سماعها أو حين يسترجعها مرسلها قبل فتحها، وتبقى إن لم تُفتح، ونحتفظ بمن أرسلها ومتى فُتحت ليراه كلاكما.',
          'من يرى بياناتك: أعضاء المساحة يرون المساحة وعاداتها واسم كل عضو وإنجازاته ووقت إنهائه. اللقب الذي تضعه لشخص خاص بك وحدك، إلا في مساحة الزوجين، حيث يراه أيضًا الشخص الذي وضعته له، ولا يغيّره غيرك. لا نبيع بياناتك ولا نعرض إعلانات. في مساحة الزوجين لا يرى الرسائل والصور إلا الطرفان. بعد أن يصبح هذا الإصدار على هاتفيكما، تكون الرسائل (ومنها المجدولة والسرية) والصور والملاحظات الصوتية والأصوات الجديدة في غرفتكما مشفّرة من طرف إلى طرف، فلا تستطيع خوادمنا قراءتها. لكننا نرى من أرسلها ومتى ونوعها وحجمها ومتى قُرئت وأيها مُيّز بنجمة أو ثُبّت أو رُدّ عليه. الرسائل المرسلة قبل هذا الإصدار ما زالت خوادمنا تستطيع قراءتها. وبعد أن تنتقل غرفتكما إلى التشفير، وذلك بعد أن يحدّث كلاكما التطبيق ويوافق أحدكما على مشاركة مفتاح الغرفة، تصبح التواريخ المميزة والرسومات والمزاج والتفاعلات وألقاب الغرفة واسمها وسؤال القفل التي تحفظانها مشفّرة من طرف إلى طرف أيضًا، ولا نزال نرى من حفظها ومتى. أما ما حُفظ قبل الانتقال فتبقى خوادمنا تستطيع قراءته إلى أن يُحوَّل. أما بيانات الحساب والتنبيهات الخفيفة وكل ما في المهام فغير مشفّرة من طرف إلى طرف. ويصنع كل هاتف مفتاح تشفيره: يبقى الجزء الخاص على الهاتف ولا نحفظ إلا الجزء العام.',
          'إشعارات الغرفة: يظهر فيها اسم شريكك أو اللقب الذي وضعته له ما دام غير مشفّر، ونوع ما وصل (مثل رسالة جديدة أو صورة أو رسالة صوتية)، ولا يظهر نص أي رسالة ولا المزاج ولا رمز التفاعل.',
          'في غرفتكما، يرى مرسل الرسالة الصوتية متى سمعها الطرف الآخر أول مرة، حتى لو كانت علامة القراءة متوقفة.',
          'شجرة الذكريات (في غرفتكما): عناوين ما تضيفه من ذكريات ورسائل وملاحظاتها وصورها مشفّرة من طرف إلى طرف بمفتاح الغرفة، فلا تستطيع خوادمنا قراءتها. لكننا نرى من أضاف كل ذكرى ونوعها ويومها وحجم صورتها ومتى أُضيفت أو عُدّلت. ولا يعطي خادمنا شريكك كلام الرسالة المؤجلة وصورتها إلا حين يأتي يومها. ولا يعدّل الذكرى أو يحذفها إلا من أضافها، وتبقى على خوادمنا إلى أن يحذفها أو تُحذف الغرفة أو حسابه. ويحتفظ هاتفك بنسخة مما فتحته، وتشملها نسختك الاحتياطية. والذكرى المحذوفة تُزال من هاتف شريكك حين يفتح الشجرة مرة أخرى.',
          'قعدتنا الشهرية (في غرفتكما): الاسم والملاحظات واللحظات ووجه اليوم وسطر الشكر والجواب والوعود والصور والملاحظات الصوتية مشفّرة من طرف إلى طرف بمفتاح غرفتكما، فلا تستطيع خوادمنا قراءتها. ونرى من أضاف كلًّا منها، وفي أي يوم، وهل هو وجه أو شكر أو جواب أو صورة، وهل اخترت مشاركته، ومتى عُرض، وحجم ملفه، ويوم قعدتكما، ومن صاحب الوعد وهل تم. لا يعطي خادمنا شريكك شيئًا مما يخصك إلا بعد عرضه في قعدة، أو بعد انتهاء تلك القعدة إن كنت اخترت مشاركته، والجواب ينتظر القعدة التالية. وما أبقيته خاصًا ولم تعرضه لا يُعطى له أبدًا. وما عُرض لا يمكن استرجاعه. ويبقى على خوادمنا إلى أن تُحذف الغرفة أو حسابك.',
          'أين تُخزَّن: Supabase (أوروبا، فرانكفورت)، وGoogle لتسجيل الدخول، وExpo وFirebase لإرسال الإشعارات. الاتصال مشفّر.',
          'يحتفظ هاتفك بنسخة من محادثة غرفتكما وصورها وملاحظاتها الصوتية وأصواتكما الخاصة، لتُفتح بلا إنترنت. تُحفظ في مساحة خاصة بالتطبيق، وليست مشفّرة هناك تشفيرًا إضافيًا. وتُحذف عند تسجيل الخروج أو مغادرة الغرفة أو الدخول بحساب آخر.',
          'ما زالت خوادمنا تحتفظ بما ترسله بعد أن يحفظه هاتفاكما (مقفلًا إن كان مشفّرًا من طرف إلى طرف) إلى أن يُحذف. الحذف التلقائي بعد التسليم غير مفعّل.',
          'عند إرسال رابط قد يزور هاتفك ذلك الموقع ليصنع معاينة صغيرة، فيرى الموقع هذا الطلب. ولا يزور الهاتف المستقبِل الموقع من أجل المعاينة.',
          'إذا فعّلت النسخ الاحتياطي، تحفظ Google Drive نسخة مقفلة من غرفتكما في مجلد مخفي في حسابك على Google.',
          'الملصقات من الصور: تُقَص على هاتفك بأداة Google ML Kit ولا تُرفع الصورة الأصلية. ترسل ML Kit إلى Google بيانات أداء واستخدام (طراز الجهاز، إصدار التطبيق، معرّف لهذا التثبيت، زمن المعالجة، الأخطاء)، ولا ترسل صورك.',
          'مكتبة الملصقات على الإنترنت (رموز نوتو المتحركة) تُحمَّل من خوادم جوجل وGitHub وjsDelivr وليس من خوادمنا. عند فتح المكتبة، أو عند ظهور ملصق منها لأول مرة، ترى هذه الخوادم عنوان IP الخاص بك، وتعرف جوجل أي صورة ملصق طُلبت، على هاتفك وعلى هاتف شريكك. كلمات البحث في الملصقات لا تغادر هاتفك. الملصقات التي حُمِّلت تبقى على هاتفك. الملصق الذي يصلك في رسالة سرية لا يُحفظ، لكن تحميله يُعلِم جوجل بأي صورة كان.',
          'الرسائل السرية: تُمسح من الخادم كلماتها أو تسجيلها أو اختيار ملصقها بعد عرضها أو سماعها، أو حين يسترجعها صاحبها قبل ذلك، والتي لا تُفتح أبدًا تبقى حتى ذلك الحين. ونحتفظ بمن أرسلها ومتى فُتحت، ويراه كلاكما. أما صورة الملصق نفسها فتبقى في لوحة الملصقات كأي ملصق. ويمكن تصوير الشاشة بهاتف آخر.',
          'خياراتك: يمكنك تعديل اسمك وألقابك ومغادرة أي مساحة، وطلب حذف حسابك وبياناتك عبر البريد المذكور (خيار الحذف داخل التطبيق قيد الإضافة)، وإيقاف الإشعارات من إعدادات الهاتف. الرسالة التي تكتبها بلا إنترنت تُحفظ على هاتفك إلى أن تُرسل، وتُحذف عند تسجيل الخروج أو بعد سبعة أيام.',
          'يمكنك حذف رسالة عندك وحدك، أو حذف رسالتك عندكما خلال ١٥ دقيقة، وتعديل رسالتك النصية خلال ١٥ دقيقة ولا يُحتفظ بالنص القديم. ما تسترجعه يُحذف من هاتف شريكك حين يحدّث تطبيقه المحادثة. أما ما تحذفه من ملاحظات صوتية وأصوات، وما أرسلته قبل حذف حسابك، فقد يبقى على هاتف شريكك إن كان قد حفظه. ونحتفظ بالرسائل النصية إلى أن تحذفها أو تُحذف المساحة أو الحساب، وقد تُحذف الملاحظات الصوتية قبل ذلك إذا قاربت مساحة التخزين على الامتلاء. لا نستخدم أدوات تحليل أو إعلانات، ونعدّ التنبيهات والملفات المرفوعة لمنع إساءة الاستخدام فقط.',
          'النسخ الاحتياطي اختياري. يمكنك حفظ نسخة من غرفتكما في مجلد مخفي في حسابك على Google Drive، مقفلة بكلمة مرور تختارها، واستعادتها على هاتف جديد بهذه الكلمة. لا تصلنا كلمة المرور ولا النسخة أبدًا، وإذا نسيتها فلن يستطيع أحد فتح النسخة. النسخ التلقائي إما متوقف أو يومي أو أسبوعي أو شهري، وعبر Wi-Fi فقط ما لم تغيّر ذلك. يحدد أندرويد وقت تشغيله، وقد لا يعمل إلا حين تفتح التطبيق مرة أخرى.',
          'تحوي النسخة رسائل المحادثة والصور والملاحظات الصوتية وأصواتكما الخاصة ومفاتيح التشفير لهاتفك وغرفتكما، ولا تحوي الرسائل السرية أبدًا. ويمكن لـ Google أن ترى تاريخها وعدد ملفاتها وحجمها وعدد رسائلها وإصدار التطبيق وأرقامًا داخلية للحساب والغرفة. وما تحذفه يُزال من النسخة عند النسخ التالي. وتبقى في حسابك على Drive حتى تحذفها، حتى بعد تسجيل الخروج أو طلب حذف حسابك.',
          'التواريخ المميزة: ما تحفظانه منها في الغرفة (الاسم واليوم، والساعة إن حددتماها، واختيارات التذكير) يُخزَّن ليراه كلاكما. والتاريخ الذي تختاران إظهاره في الصفحة الرئيسية يظهر هناك دون قفل الغرفة.',
          'الأطفال: التطبيق غير موجّه للأطفال دون ١٣ سنة.',
        ],
      },
    ],
  },
};
