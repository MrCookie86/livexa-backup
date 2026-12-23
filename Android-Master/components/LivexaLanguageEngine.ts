import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'livexa.app.language.v1';
const keys = 'Settings and privacy|Account|Privacy|Security & Permissions|Age & Identity Verification|Balance & Wallet|Share Profile|Notifications|About LIVEXA|Language|Dark Mode|Content Preferences|Activity Center|LIVE Settings|Help & Support|Log Out|Coming soon|Search languages|Done|Some screens may still appear in English.|CONTENT & DISPLAY|SUPPORT & ABOUT'.split('|');
const raw = `en|English|English|Settings and privacy|Account|Privacy|Security & Permissions|Age & Identity Verification|Balance & Wallet|Share Profile|Notifications|About LIVEXA|Language|Dark Mode|Content Preferences|Activity Center|LIVE Settings|Help & Support|Log Out|Coming soon|Search languages|Done|Some screens may still appear in English.|CONTENT & DISPLAY|SUPPORT & ABOUT
ur|اردو|Urdu|ترتیبات اور رازداری|اکاؤنٹ|رازداری|سیکیورٹی اور اجازتیں|عمر اور شناخت کی تصدیق|بیلنس اور والیٹ|پروفائل شیئر کریں|اطلاعات|LIVEXA کے بارے میں|زبان|ڈارک موڈ|مواد کی ترجیحات|سرگرمی کا مرکز|لائیو ترتیبات|مدد اور سپورٹ|لاگ آؤٹ|جلد آرہا ہے|زبان تلاش کریں|مکمل|کچھ اسکرینیں ابھی انگریزی میں ہو سکتی ہیں۔|مواد اور ڈسپلے|مدد اور معلومات
ar|العربية|Arabic|الإعدادات والخصوصية|الحساب|الخصوصية|الأمان والأذونات|التحقق من العمر والهوية|الرصيد والمحفظة|مشاركة الملف الشخصي|الإشعارات|حول LIVEXA|اللغة|الوضع الداكن|تفضيلات المحتوى|مركز النشاط|إعدادات البث المباشر|المساعدة والدعم|تسجيل الخروج|قريبًا|البحث عن اللغات|تم|قد تظل بعض الشاشات باللغة الإنجليزية.|المحتوى والعرض|الدعم والمعلومات
hi|हिन्दी|Hindi|सेटिंग्स और गोपनीयता|खाता|गोपनीयता|सुरक्षा और अनुमतियाँ|आयु और पहचान सत्यापन|बैलेंस और वॉलेट|प्रोफ़ाइल साझा करें|सूचनाएँ|LIVEXA के बारे में|भाषा|डार्क मोड|सामग्री प्राथमिकताएँ|गतिविधि केंद्र|लाइव सेटिंग्स|सहायता और समर्थन|लॉग आउट|जल्द आ रहा है|भाषाएँ खोजें|पूर्ण|कुछ स्क्रीन अभी अंग्रेज़ी में हो सकती हैं।|सामग्री और प्रदर्शन|सहायता और जानकारी
bn|বাংলা|Bengali|সেটিংস ও গোপনীয়তা|অ্যাকাউন্ট|গোপনীয়তা|নিরাপত্তা ও অনুমতি|বয়স ও পরিচয় যাচাই|ব্যালেন্স ও ওয়ালেট|প্রোফাইল শেয়ার করুন|বিজ্ঞপ্তি|LIVEXA সম্পর্কে|ভাষা|ডার্ক মোড|কনটেন্ট পছন্দ|কার্যকলাপ কেন্দ্র|লাইভ সেটিংস|সহায়তা ও সমর্থন|লগ আউট|শীঘ্রই আসছে|ভাষা খুঁজুন|সম্পন্ন|কিছু স্ক্রিন এখনও ইংরেজিতে থাকতে পারে।|কনটেন্ট ও প্রদর্শন|সহায়তা ও তথ্য
pa|ਪੰਜਾਬੀ|Punjabi|ਸੈਟਿੰਗਾਂ ਅਤੇ ਪਰਦੇਦਾਰੀ|ਖਾਤਾ|ਪਰਦੇਦਾਰੀ|ਸੁਰੱਖਿਆ ਅਤੇ ਇਜਾਜ਼ਤਾਂ|ਉਮਰ ਅਤੇ ਪਛਾਣ ਦੀ ਪੁਸ਼ਟੀ|ਬਕਾਇਆ ਅਤੇ ਵਾਲਿਟ|ਪ੍ਰੋਫਾਈਲ ਸਾਂਝੀ ਕਰੋ|ਸੂਚਨਾਵਾਂ|LIVEXA ਬਾਰੇ|ਭਾਸ਼ਾ|ਡਾਰਕ ਮੋਡ|ਸਮੱਗਰੀ ਤਰਜੀਹਾਂ|ਸਰਗਰਮੀ ਕੇਂਦਰ|ਲਾਈਵ ਸੈਟਿੰਗਾਂ|ਮਦਦ ਅਤੇ ਸਹਾਇਤਾ|ਲਾਗ ਆਉਟ|ਜਲਦੀ ਆ ਰਿਹਾ ਹੈ|ਭਾਸ਼ਾਵਾਂ ਖੋਜੋ|ਮੁਕੰਮਲ|ਕੁਝ ਸਕ੍ਰੀਨਾਂ ਹਾਲੇ ਅੰਗਰੇਜ਼ੀ ਵਿੱਚ ਹੋ ਸਕਦੀਆਂ ਹਨ।|ਸਮੱਗਰੀ ਅਤੇ ਡਿਸਪਲੇ|ਸਹਾਇਤਾ ਅਤੇ ਜਾਣਕਾਰੀ
ps|پښتو|Pashto|تنظیمات او محرمیت|حساب|محرمیت|امنیت او اجازې|د عمر او هویت تایید|بیلانس او بټوه|پروفایل شریک کړئ|خبرتیاوې|د LIVEXA په اړه|ژبه|تیاره حالت|د منځپانګې غوره توبونه|د فعالیت مرکز|د ژوندۍ خپرونې تنظیمات|مرسته او ملاتړ|وتل|ژر راځي|ژبې ولټوئ|بشپړ|ځینې پردې ښايي لا په انګلیسي وي.|منځپانګه او ښودنه|ملاتړ او معلومات
ta|தமிழ்|Tamil|அமைப்புகள் மற்றும் தனியுரிமை|கணக்கு|தனியுரிமை|பாதுகாப்பு மற்றும் அனுமதிகள்|வயது மற்றும் அடையாளச் சரிபார்ப்பு|இருப்பு மற்றும் பணப்பை|சுயவிவரத்தைப் பகிர்|அறிவிப்புகள்|LIVEXA பற்றி|மொழி|இருண்ட பயன்முறை|உள்ளடக்க விருப்பங்கள்|செயல்பாட்டு மையம்|நேரலை அமைப்புகள்|உதவி மற்றும் ஆதரவு|வெளியேறு|விரைவில்|மொழிகளைத் தேடு|முடிந்தது|சில திரைகள் இன்னும் ஆங்கிலத்தில் இருக்கலாம்.|உள்ளடக்கம் மற்றும் காட்சி|ஆதரவு மற்றும் தகவல்
te|తెలుగు|Telugu|సెట్టింగ్‌లు మరియు గోప్యత|ఖాతా|గోప్యత|భద్రత మరియు అనుమతులు|వయస్సు మరియు గుర్తింపు ధృవీకరణ|బ్యాలెన్స్ మరియు వాలెట్|ప్రొఫైల్ పంచుకోండి|నోటిఫికేషన్‌లు|LIVEXA గురించి|భాష|డార్క్ మోడ్|కంటెంట్ ప్రాధాన్యతలు|కార్యాచరణ కేంద్రం|లైవ్ సెట్టింగ్‌లు|సహాయం మరియు మద్దతు|లాగ్ అవుట్|త్వరలో|భాషలను వెతకండి|పూర్తి|కొన్ని స్క్రీన్‌లు ఇంకా ఆంగ్లంలో ఉండవచ్చు.|కంటెంట్ మరియు ప్రదర్శన|మద్దతు మరియు సమాచారం
gu|ગુજરાતી|Gujarati|સેટિંગ્સ અને ગોપનીયતા|એકાઉન્ટ|ગોપનીયતા|સુરક્ષા અને પરવાનગીઓ|ઉંમર અને ઓળખની ચકાસણી|બેલેન્સ અને વૉલેટ|પ્રોફાઇલ શેર કરો|સૂચનાઓ|LIVEXA વિશે|ભાષા|ડાર્ક મોડ|સામગ્રીની પસંદગીઓ|પ્રવૃત્તિ કેન્દ્ર|લાઇવ સેટિંગ્સ|મદદ અને સપોર્ટ|લૉગ આઉટ|ટૂંક સમયમાં|ભાષાઓ શોધો|પૂર્ણ|કેટલીક સ્ક્રીન હજુ અંગ્રેજીમાં હોઈ શકે છે.|સામગ્રી અને ડિસ્પ્લે|સપોર્ટ અને માહિતી
ne|नेपाली|Nepali|सेटिङ र गोपनीयता|खाता|गोपनीयता|सुरक्षा र अनुमतिहरू|उमेर र पहिचान प्रमाणीकरण|ब्यालेन्स र वालेट|प्रोफाइल साझा गर्नुहोस्|सूचनाहरू|LIVEXA बारे|भाषा|डार्क मोड|सामग्री प्राथमिकताहरू|गतिविधि केन्द्र|लाइभ सेटिङ|मद्दत र सहायता|लग आउट|चाँडै आउँदैछ|भाषाहरू खोज्नुहोस्|सम्पन्न|केही स्क्रिन अझै अंग्रेजीमा हुन सक्छन्।|सामग्री र प्रदर्शन|सहायता र जानकारी
si|සිංහල|Sinhala|සැකසුම් සහ පෞද්ගලිකත්වය|ගිණුම|පෞද්ගලිකත්වය|ආරක්ෂාව සහ අවසර|වයස සහ අනන්‍යතාව තහවුරු කිරීම|ශේෂය සහ පසුම්බිය|පැතිකඩ බෙදාගන්න|දැනුම්දීම්|LIVEXA ගැන|භාෂාව|අඳුරු මාදිලිය|අන්තර්ගත මනාප|ක්‍රියාකාරකම් මධ්‍යස්ථානය|සජීවී සැකසුම්|උදව් සහ සහාය|පිටවන්න|ළඟදීම|භාෂා සොයන්න|අවසන්|සමහර තිර තවමත් ඉංග්‍රීසියෙන් තිබිය හැකිය.|අන්තර්ගතය සහ දර්ශනය|සහාය සහ තොරතුරු
fa|فارسی|Persian|تنظیمات و حریم خصوصی|حساب کاربری|حریم خصوصی|امنیت و مجوزها|تأیید سن و هویت|موجودی و کیف پول|اشتراک‌گذاری نمایه|اعلان‌ها|درباره LIVEXA|زبان|حالت تاریک|ترجیحات محتوا|مرکز فعالیت|تنظیمات پخش زنده|راهنما و پشتیبانی|خروج|به‌زودی|جستجوی زبان‌ها|انجام شد|ممکن است برخی صفحه‌ها همچنان انگلیسی باشند.|محتوا و نمایش|پشتیبانی و اطلاعات
tr|Türkçe|Turkish|Ayarlar ve gizlilik|Hesap|Gizlilik|Güvenlik ve izinler|Yaş ve kimlik doğrulama|Bakiye ve cüzdan|Profili paylaş|Bildirimler|LIVEXA hakkında|Dil|Koyu mod|İçerik tercihleri|Etkinlik merkezi|CANLI yayın ayarları|Yardım ve destek|Çıkış yap|Çok yakında|Dilleri ara|Tamam|Bazı ekranlar hâlâ İngilizce olabilir.|İçerik ve görünüm|Destek ve bilgi
fr|Français|French|Paramètres et confidentialité|Compte|Confidentialité|Sécurité et autorisations|Vérification de l’âge et de l’identité|Solde et portefeuille|Partager le profil|Notifications|À propos de LIVEXA|Langue|Mode sombre|Préférences de contenu|Centre d’activité|Paramètres du LIVE|Aide et assistance|Déconnexion|Bientôt disponible|Rechercher des langues|Terminé|Certains écrans peuvent encore être en anglais.|Contenu et affichage|Assistance et informations
de|Deutsch|German|Einstellungen und Datenschutz|Konto|Datenschutz|Sicherheit und Berechtigungen|Alters- und Identitätsprüfung|Guthaben und Wallet|Profil teilen|Benachrichtigungen|Über LIVEXA|Sprache|Dunkelmodus|Inhaltspräferenzen|Aktivitätscenter|LIVE-Einstellungen|Hilfe und Support|Abmelden|Demnächst|Sprachen suchen|Fertig|Einige Ansichten können noch auf Englisch sein.|Inhalte und Anzeige|Support und Informationen
es|Español|Spanish|Ajustes y privacidad|Cuenta|Privacidad|Seguridad y permisos|Verificación de edad e identidad|Saldo y monedero|Compartir perfil|Notificaciones|Acerca de LIVEXA|Idioma|Modo oscuro|Preferencias de contenido|Centro de actividad|Ajustes de LIVE|Ayuda y soporte|Cerrar sesión|Próximamente|Buscar idiomas|Listo|Algunas pantallas aún pueden estar en inglés.|Contenido y pantalla|Soporte e información
it|Italiano|Italian|Impostazioni e privacy|Account|Privacy|Sicurezza e autorizzazioni|Verifica di età e identità|Saldo e portafoglio|Condividi profilo|Notifiche|Informazioni su LIVEXA|Lingua|Modalità scura|Preferenze dei contenuti|Centro attività|Impostazioni LIVE|Aiuto e assistenza|Esci|Prossimamente|Cerca lingue|Fatto|Alcune schermate potrebbero essere ancora in inglese.|Contenuti e schermo|Assistenza e informazioni
pt|Português|Portuguese|Configurações e privacidade|Conta|Privacidade|Segurança e permissões|Verificação de idade e identidade|Saldo e carteira|Compartilhar perfil|Notificações|Sobre a LIVEXA|Idioma|Modo escuro|Preferências de conteúdo|Central de atividades|Configurações de LIVE|Ajuda e suporte|Sair|Em breve|Pesquisar idiomas|Concluído|Algumas telas ainda podem estar em inglês.|Conteúdo e exibição|Suporte e informações
ru|Русский|Russian|Настройки и конфиденциальность|Аккаунт|Конфиденциальность|Безопасность и разрешения|Проверка возраста и личности|Баланс и кошелёк|Поделиться профилем|Уведомления|О LIVEXA|Язык|Тёмная тема|Предпочтения контента|Центр активности|Настройки эфира|Помощь и поддержка|Выйти|Скоро|Поиск языков|Готово|Некоторые экраны пока могут быть на английском.|Контент и отображение|Поддержка и информация
nl|Nederlands|Dutch|Instellingen en privacy|Account|Privacy|Beveiliging en machtigingen|Leeftijds- en identiteitsverificatie|Saldo en portemonnee|Profiel delen|Meldingen|Over LIVEXA|Taal|Donkere modus|Inhoudsvoorkeuren|Activiteitencentrum|LIVE-instellingen|Hulp en ondersteuning|Uitloggen|Binnenkort|Talen zoeken|Gereed|Sommige schermen zijn mogelijk nog in het Engels.|Inhoud en weergave|Ondersteuning en informatie
uk|Українська|Ukrainian|Налаштування та конфіденційність|Обліковий запис|Конфіденційність|Безпека й дозволи|Перевірка віку та особи|Баланс і гаманець|Поділитися профілем|Сповіщення|Про LIVEXA|Мова|Темний режим|Налаштування контенту|Центр активності|Налаштування трансляції|Допомога й підтримка|Вийти|Незабаром|Пошук мов|Готово|Деякі екрани ще можуть бути англійською.|Контент і відображення|Підтримка та інформація
pl|Polski|Polish|Ustawienia i prywatność|Konto|Prywatność|Bezpieczeństwo i uprawnienia|Weryfikacja wieku i tożsamości|Saldo i portfel|Udostępnij profil|Powiadomienia|O LIVEXA|Język|Tryb ciemny|Preferencje treści|Centrum aktywności|Ustawienia LIVE|Pomoc i wsparcie|Wyloguj się|Wkrótce|Szukaj języków|Gotowe|Niektóre ekrany mogą nadal być po angielsku.|Treści i wyświetlanie|Wsparcie i informacje
zh-Hans|简体中文|Chinese Simplified|设置与隐私|账户|隐私|安全与权限|年龄与身份验证|余额与钱包|分享个人资料|通知|关于 LIVEXA|语言|深色模式|内容偏好|活动中心|直播设置|帮助与支持|退出登录|即将推出|搜索语言|完成|部分页面可能仍以英语显示。|内容与显示|支持与信息
zh-Hant|繁體中文|Chinese Traditional|設定與隱私|帳戶|隱私|安全與權限|年齡與身分驗證|餘額與錢包|分享個人資料|通知|關於 LIVEXA|語言|深色模式|內容偏好|活動中心|直播設定|協助與支援|登出|即將推出|搜尋語言|完成|部分頁面可能仍以英文顯示。|內容與顯示|支援與資訊
ja|日本語|Japanese|設定とプライバシー|アカウント|プライバシー|セキュリティと権限|年齢・本人確認|残高とウォレット|プロフィールを共有|通知|LIVEXA について|言語|ダークモード|コンテンツの設定|アクティビティセンター|LIVE 設定|ヘルプとサポート|ログアウト|近日公開|言語を検索|完了|一部の画面は英語のままの場合があります。|コンテンツと表示|サポートと情報
ko|한국어|Korean|설정 및 개인정보|계정|개인정보|보안 및 권한|연령 및 신원 확인|잔액 및 지갑|프로필 공유|알림|LIVEXA 정보|언어|다크 모드|콘텐츠 환경설정|활동 센터|LIVE 설정|도움말 및 지원|로그아웃|출시 예정|언어 검색|완료|일부 화면은 아직 영어로 표시될 수 있습니다.|콘텐츠 및 표시|지원 및 정보
id|Bahasa Indonesia|Indonesian|Pengaturan dan privasi|Akun|Privasi|Keamanan dan izin|Verifikasi usia dan identitas|Saldo dan dompet|Bagikan profil|Notifikasi|Tentang LIVEXA|Bahasa|Mode gelap|Preferensi konten|Pusat aktivitas|Pengaturan LIVE|Bantuan dan dukungan|Keluar|Segera hadir|Cari bahasa|Selesai|Beberapa layar mungkin masih dalam bahasa Inggris.|Konten dan tampilan|Dukungan dan informasi
ms|Bahasa Melayu|Malay|Tetapan dan privasi|Akaun|Privasi|Keselamatan dan kebenaran|Pengesahan umur dan identiti|Baki dan dompet|Kongsi profil|Pemberitahuan|Tentang LIVEXA|Bahasa|Mod gelap|Pilihan kandungan|Pusat aktiviti|Tetapan LIVE|Bantuan dan sokongan|Log keluar|Akan datang|Cari bahasa|Selesai|Sesetengah skrin mungkin masih dalam bahasa Inggeris.|Kandungan dan paparan|Sokongan dan maklumat
th|ไทย|Thai|การตั้งค่าและความเป็นส่วนตัว|บัญชี|ความเป็นส่วนตัว|ความปลอดภัยและสิทธิ์|การยืนยันอายุและตัวตน|ยอดเงินและกระเป๋าเงิน|แชร์โปรไฟล์|การแจ้งเตือน|เกี่ยวกับ LIVEXA|ภาษา|โหมดมืด|การตั้งค่าเนื้อหา|ศูนย์กิจกรรม|การตั้งค่า LIVE|ความช่วยเหลือและการสนับสนุน|ออกจากระบบ|เร็วๆ นี้|ค้นหาภาษา|เสร็จสิ้น|บางหน้าจออาจยังเป็นภาษาอังกฤษ|เนื้อหาและการแสดงผล|การสนับสนุนและข้อมูล
vi|Tiếng Việt|Vietnamese|Cài đặt và quyền riêng tư|Tài khoản|Quyền riêng tư|Bảo mật và quyền|Xác minh tuổi và danh tính|Số dư và ví|Chia sẻ hồ sơ|Thông báo|Giới thiệu LIVEXA|Ngôn ngữ|Chế độ tối|Tùy chọn nội dung|Trung tâm hoạt động|Cài đặt LIVE|Trợ giúp và hỗ trợ|Đăng xuất|Sắp ra mắt|Tìm ngôn ngữ|Xong|Một số màn hình có thể vẫn bằng tiếng Anh.|Nội dung và hiển thị|Hỗ trợ và thông tin
fil|Filipino|Filipino|Mga setting at privacy|Account|Privacy|Seguridad at mga pahintulot|Pagpapatunay ng edad at pagkakakilanlan|Balanse at wallet|Ibahagi ang profile|Mga abiso|Tungkol sa LIVEXA|Wika|Dark mode|Mga kagustuhan sa content|Sentro ng aktibidad|Mga setting ng LIVE|Tulong at suporta|Mag-log out|Malapit na|Maghanap ng wika|Tapos na|Maaaring nasa English pa ang ilang screen.|Content at display|Suporta at impormasyon
sw|Kiswahili|Swahili|Mipangilio na faragha|Akaunti|Faragha|Usalama na ruhusa|Uthibitishaji wa umri na utambulisho|Salio na pochi|Shiriki wasifu|Arifa|Kuhusu LIVEXA|Lugha|Hali ya giza|Mapendeleo ya maudhui|Kituo cha shughuli|Mipangilio ya LIVE|Msaada na usaidizi|Ondoka|Inakuja hivi karibuni|Tafuta lugha|Imekamilika|Baadhi ya skrini zinaweza kuwa bado kwa Kiingereza.|Maudhui na onyesho|Usaidizi na taarifa
af|Afrikaans|Afrikaans|Instellings en privaatheid|Rekening|Privaatheid|Sekuriteit en toestemmings|Ouderdom- en identiteitsverifikasie|Saldo en beursie|Deel profiel|Kennisgewings|Meer oor LIVEXA|Taal|Donker modus|Inhoudvoorkeure|Aktiwiteitsentrum|LIVE-instellings|Hulp en ondersteuning|Meld af|Binnekort|Soek tale|Klaar|Sommige skerms kan nog in Engels wees.|Inhoud en vertoon|Ondersteuning en inligting`;

export const LIVEXA_LANGUAGES = raw.trim().split(/\r?\n/).map(row => {
  const [code, nativeName, name, ...values] = row.split('|');
  const translations: Record<string, string> = {};

  keys.forEach((key, index) => {
    translations[key.toLowerCase()] = values[index] || key;
  });

  return {
    code,
    nativeName,
    name,
    translations,
    rtl: ['ar', 'ur', 'fa', 'ps'].includes(code),
  };
});

type Snapshot = {
  code: string;
  ready: boolean;
};

let snapshot: Snapshot = {
  code: 'en',
  ready: false,
};

const listeners = new Set<() => void>();
let loading: Promise<void> | null = null;

function publish(next: Snapshot) {
  snapshot = next;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return snapshot;
}

function loadLanguage(): Promise<void> {
  if (!loading) {
    loading = (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        const valid = LIVEXA_LANGUAGES.some(lang => lang.code === saved);

        publish({
          code: valid && saved ? saved : 'en',
          ready: true,
        });
      } catch {
        publish({ code: 'en', ready: true });
      }
    })();
  }

  return loading;
}

export async function saveLivexaLanguage(code: string) {
  if (!LIVEXA_LANGUAGES.some(lang => lang.code === code)) {
    throw new Error('Unsupported language');
  }

  await loadLanguage();
  await AsyncStorage.setItem(STORAGE_KEY, code);
  publish({ code, ready: true });
}

export function useLivexaLanguage() {
  const current = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot
  );

  useEffect(() => {
    void loadLanguage();
  }, []);

  const language = LIVEXA_LANGUAGES.find(
    lang => lang.code === current.code
  ) ?? LIVEXA_LANGUAGES[0];

  const t = (key: string) => {
    if (language.code === 'en') return key;
    return language.translations[key.toLowerCase()] || key;
  };

  return {
    language,
    ready: current.ready,
    rtl: language.rtl,
    t,
  };
}