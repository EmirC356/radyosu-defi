/**
 * All UI text, Turkish. To switch language, copy this file (e.g. en.ts), translate the
 * values and point i18n/index.ts at it. Keys and function signatures must stay the same.
 */
const statusLabels: Record<number, string> = {
  0: "Yok",
  1: "Kayıtlı",
  2: "Alıcı onayladı",
  3: "Fonlandı",
  4: "Ödendi",
  5: "Temerrüt",
};

export const tr = {
  locale: "tr-TR",

  app: {
    name: "Radyosu Fatura",
    tagline: "Aile işletmeleri için fatura finansmanı, Avalanche Fuji üzerinde",
    testnet: "Fuji test ağı · test USDC, gerçek değeri yok",
  },

  nav: {
    home: "Başlangıç",
    seller: "İşletme",
    buyer: "Alıcı firma",
    investor: "Yatırımcı",
  },

  wallet: {
    connect: "Cüzdan bağla",
    connecting: "Bağlanıyor…",
    disconnect: "Çık",
    noWallet: "Tarayıcıda cüzdan bulunamadı.",
    noWalletHelp: "Core veya MetaMask eklentisini kurup sayfayı yenileyin.",
    connectFirst: "Devam etmek için cüzdanınızı bağlayın.",
    wrongNetwork: "Cüzdanınız başka bir ağda. Bu uygulama yalnızca Avalanche Fuji test ağında çalışır.",
    switchToFuji: "Fuji'ye geç",
    switching: "Ağ değiştiriliyor…",
    switchFailed: "Ağ değiştirilemedi. Cüzdanınızdan Avalanche Fuji'yi seçin.",
    balance: (amount: string) => `Bakiye: ${amount}`,
    needFunds: "Test USDC veya gaz için test AVAX mı lazım?",
    faucet: "Hackathon musluğu",
  },

  notDeployed: {
    title: "Kontrat henüz yayında değil",
    body: "Fatura kontratı Fuji'ye henüz deploy edilmedi. Adresi gelince bu sayfa gerçek veriyle çalışacak. Burada örnek veya sahte veri gösterilmez.",
    hint: "Geliştiriciler için: web/.env.local dosyasına NEXT_PUBLIC_MARKET_ADDRESS ekleyin.",
  },

  simulated: {
    label: "Demo için simüle edildi",
    invoice: "Fatura, e-Fatura (GİB) sistemine karşı doğrulanmıyor. Gerçek üründe bu adım e-Fatura entegrasyonuyla yapılacak.",
    buyer: "Alıcı firmanın rolünü demoda ekip (veya jüri) kendi cüzdanıyla oynuyor. Gerçek üründe onay ve ödemeyi alıcı firmanın kendisi yapar.",
  },

  status: statusLabels,

  home: {
    title: "Faturanız 60 gün sonra mı ödenecek? Nakdi bugün alın.",
    lead: "İşletme faturasını kaydeder, alıcı firma zincir üzerinde onaylar, yatırımcı iskontolu olarak USDC ile fonlar. Vade gelince alıcı öder, kontrat parayı yatırımcıya aktarır.",
    flowTitle: "Demo akışı (2 dakikadan kısa)",
    steps: [
      { role: "İşletme", text: "Tutar, vade ve alıcı adresiyle faturayı kaydet." },
      { role: "Alıcı firma", text: "Faturayı zincir üzerinde onayla." },
      { role: "Yatırımcı", text: "Onaylı faturayı USDC ile fonla; işletme parayı hemen alır." },
      { role: "Alıcı firma", text: "Faturayı öde; kontrat tutarı yatırımcıya aktarır." },
    ],
    roles: "Üç rol üç ayrı cüzdan hesabıdır: kontrat işletmenin kendi faturasını onaylamasına veya fonlamasına izin vermez. Rol değiştirmek için cüzdanınızda hesap değiştirin; sayfa kendiliğinden güncellenir.",
    start: "İşletme olarak başla",
    needs: "Gerekenler: üç hesaplı bir tarayıcı cüzdanı, Fuji'de biraz test AVAX ve test USDC.",
    stats: (n: number) => `Kontratta ${n} fatura kayıtlı`,
  },

  seller: {
    title: "İşletme: faturamı finanse et",
    formTitle: "Yeni fatura kaydet",
    amount: "Fatura tutarı (USDC)",
    dueDate: "Vade tarihi",
    buyer: "Alıcı firmanın cüzdan adresi",
    useDemoBuyer: "Demo alıcı firmayı kullan",
    buyerNotSelf: "Alıcı siz olamazsınız: alıcı firma için cüzdanınızdaki başka bir hesabın adresini girin.",
    discount: "Yatırımcıya iskonto (%)",
    discountHelp: (pct: string, price: string) => `Yatırımcı faturayı %${pct} iskontoyla alır: fonlandığında size ${price} ödenir.`,
    invoice: "Fatura",
    invoiceFile: "Dosya seç (PDF, XML…)",
    invoiceNumber: "veya fatura numarası",
    invoicePrivacy: "Dosya tarayıcınızdan çıkmaz. Yalnızca parmak izi (hash) zincire yazılır; aynı fatura iki kez kaydedilemez. Fatura numarası sizin adresinizle birlikte hash'lenir.",
    hash: "Parmak izi",
    hashing: "Hesaplanıyor…",
    submit: "Faturayı kaydet",
    duplicate: (id: string) => `Bu fatura zaten kayıtlı (Fatura #${id}). Aynı fatura iki kez kaydedilemez.`,
    mine: "Faturalarım",
    empty: "Henüz kayıtlı faturanız yok.",
    registeredAs: (id: string) => `Fatura #${id} kaydedildi.`,
    errors: {
      amount: "Geçerli bir tutar girin.",
      dueDate: "Vade bugünden sonra olmalı.",
      buyer: "Geçerli bir 0x… adresi girin.",
      discount: "İskonto 0,01 ile 50 arasında olmalı.",
      invoice: "Bir dosya seçin veya fatura numarası girin.",
    },
  },

  buyer: {
    title: "Alıcı firma",
    toConfirm: "Onayınızı bekleyen faturalar",
    toConfirmEmpty: "Onay bekleyen fatura yok.",
    toRepay: "Ödemeniz gereken faturalar",
    toRepayEmpty: "Ödenecek fatura yok.",
    done: "Diğer faturalarım (fonlanmayı bekleyen veya kapanan)",
    doneEmpty: "Yok.",
    confirm: "Faturayı onayla",
    checkSeller: "Onaylamadan önce: bu adres size gerçekten fatura kesen işletmenin adresi mi? Başkası aynı faturayı kendi adına kaydetmiş olabilir; yanlış kaydı onaylarsanız yatırımcının parası o kişiye gider.",
    sellerLabel: "Faturayı kesen işletme",
    pastDue: "Vadesi geçti; artık onaylanamaz ve fonlanamaz.",
    late: "Vadesi geçti, temerrütte. Geç ödeme de yatırımcıya ulaşır.",
    repay: (amount: string) => `${amount} öde`,
  },

  investor: {
    title: "Yatırımcı: fonlanmayı bekleyen faturalar",
    lead: "Alıcı firmanın onayladığı faturalar. Fonladığınızda işletme parayı hemen alır; vade gelince alıcı firma tam tutarı öder ve kontrat size aktarır.",
    available: "Fonlanabilir faturalar",
    empty: "Şu an fonlanacak onaylı fatura yok.",
    mine: "Fonladığım faturalar",
    mineEmpty: "Henüz fatura fonlamadınız.",
    fund: (amount: string) => `${amount} ile fonla`,
    ownReceivable: "Bu faturanın işletmesi veya alıcısı sizsiniz; fonlamak için başka bir hesaba geçin.",
    fee: (pct: string) => `Platform ücreti: kazancın %${pct}'i (ödeme anında kesilir)`,
    risk: "Test ağı. Alıcı ödemezse vade sonrası fatura temerrüde düşer; bu demoda teminat veya sigorta yok.",
  },

  receivable: {
    title: (id: string) => `Fatura #${id}`,
    face: "Fatura tutarı",
    price: "Fonlama tutarı",
    discount: "İskonto",
    due: "Vade",
    daysLeft: (d: number) => (d >= 0 ? `${d} gün kaldı` : `${-d} gün geçti`),
    profit: "Yatırımcı kazancı",
    fee: "Platform ücreti",
    return: "Getiri",
    annual: "yaklaşık yıllık",
    seller: "İşletme",
    buyer: "Alıcı firma",
    investor: "Yatırımcı",
    hash: "Fatura parmak izi",
    details: "Detay",
    you: "(siz)",
    notFound: "Bu numarada fatura yok.",
    timeline: "Durum geçmişi",
    steps: {
      Registered: "İşletme faturayı kaydetti",
      Confirmed: "Alıcı firma onayladı",
      Funded: "Yatırımcı fonladı, işletmeye ödendi",
      Repaid: "Alıcı ödedi, yatırımcıya aktarıldı",
      Defaulted: "Vadesinde ödenmedi, temerrüde düştü",
    } as Record<string, string>,
    viewTx: "İşlemi gör",
    txUnknown: "İşlem bağlantısı bulunamadı",
    markDefaulted: "Temerrüt olarak işaretle",
    graceInfo: (when: string) => `Ödenmezse ${when} sonrasında temerrüt olarak işaretlenebilir.`,
    switchAccount: "Bu adım başka bir rolün: cüzdanınızda o hesaba geçin.",
    back: "Geri",
    explorer: "Kontratı Snowtrace'te gör",
  },

  tx: {
    approve: (amount: string) => `1/2 · ${amount} harcama izni`,
    action: "2/2 · İşlem",
    twoSteps: "İki adım: önce USDC harcama izni, sonra işlem. İki onay penceresi açılacak.",
    checking: "Kontrol ediliyor…",
    wallet: "Cüzdanınızda onaylayın…",
    pending: "Ağa gönderildi, onay bekleniyor…",
    confirmed: "Onaylandı",
    rejected: "İşlemi cüzdanda reddettiniz. Hiçbir şey gönderilmedi.",
    reverted: "İşlem zincirde geri alındı (revert). Para hareketi olmadı.",
    wouldRevert: "Bu işlem başarısız olur, gönderilmedi:",
    insufficient: (need: string, have: string) => `Yetersiz USDC: ${need} gerekli, bakiyeniz ${have}.`,
    failed: "Bir hata oluştu:",
    view: "Snowtrace'te gör",
    retry: "Tekrar dene",
    dismiss: "Kapat",
  },

  /** Messages for the contract's custom errors (contracts/INTERFACE.md). */
  contractErrors: {
    ZeroHash: "Fatura parmak izi boş.",
    DuplicateHash: (id: string) => `Bu fatura zaten kayıtlı (Fatura #${id}).`,
    ZeroAddress: "Alıcı adresi boş olamaz.",
    SellerIsBuyer: "Alıcı firma, işletmenin kendisi olamaz.",
    ZeroAmount: "Tutar sıfır olamaz.",
    AmountTooLarge: "Tutar çok büyük.",
    InvalidDiscount: "İskonto %0,01 ile %50 arasında olmalı.",
    InvalidDueDate: "Vade tarihi gelecekte olmalı.",
    InvalidStatus: (s: string) => `Fatura bu işlem için uygun durumda değil (şu anki durum: ${statusLabels[Number(s)] ?? s}).`,
    NotBuyer: "Bu işlemi yalnızca alıcı firma yapabilir.",
    SelfFunding: "İşletme veya alıcı kendi faturasını fonlayamaz.",
    PastDue: "Vadesi geçmiş fatura onaylanamaz veya fonlanamaz.",
    GracePeriodNotOver: "Temerrüt için ek süre henüz dolmadı.",
    ERC20InsufficientAllowance: "USDC harcama izni yetersiz.",
    ERC20InsufficientBalance: "USDC bakiyesi yetersiz.",
  } as Record<string, string | ((arg: string) => string)>,

  common: {
    loading: "Yükleniyor…",
    error: "Kontrattan veri okunamadı. Ağ bağlantısını ve kontrat adresini kontrol edin.",
    refresh: "Yenile",
  },
};

export type Strings = typeof tr;
