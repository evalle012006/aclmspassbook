// Help-page questions. Filipino text is a DRAFT: have branch staff review it.
// Deliberately contains NO branch hours or phone numbers (not verified yet):
// answers send people to their own branch.
export const FAQ = [
  {
    q: { en: "How do my savings (MCBU) work?", fil: "Paano gumagana ang ipon ko (MCBU)?" },
    a: {
      en: "A small amount is saved every time you make a payment. It keeps growing across your loans. You can withdraw it once it is above the minimum balance, or when you close your account.",
      fil: "May maliit na halagang naiipon sa bawat bayad ninyo. Patuloy itong lumalaki kahit magkaroon kayo ng bagong loan. Puwede ninyo itong i-withdraw kapag lampas na sa minimum na balanse, o kapag isinara ninyo ang account.",
    },
  },
  {
    q: { en: "How do I withdraw my savings?", fil: "Paano ako mag-withdraw ng ipon?" },
    a: {
      en: "Open the Savings tab to see if you can withdraw and how much. Then tell your Loan Officer that you want to withdraw. The app does not move money by itself.",
      fil: "Buksan ang Ipon tab para makita kung puwede kayong mag-withdraw at magkano. Pagkatapos, sabihin sa inyong Loan Officer na gusto ninyong mag-withdraw. Hindi gumagalaw ang pera sa app mismo.",
    },
  },
  {
    q: { en: "My payment is not showing. What do I do?", fil: "Hindi lumalabas ang bayad ko. Ano ang gagawin?" },
    a: {
      en: "Payments appear after your Loan Officer records them, so it can take a little time. Pull down on the screen to refresh. If it is still missing, keep your receipt and talk to your Loan Officer or Branch Manager.",
      fil: "Lumalabas ang bayad pagkatapos itong maitala ng inyong Loan Officer, kaya maaaring tumagal nang kaunti. I-pull down ang screen para mag-refresh. Kung wala pa rin, itabi ang resibo at makipag-usap sa inyong Loan Officer o Branch Manager.",
    },
  },
  {
    q: { en: "What is the QR code for?", fil: "Para saan ang QR code?" },
    a: {
      en: "Show your QR code to your Loan Officer when you pay, so they can find your account quickly. Do not post it online.",
      fil: "Ipakita ang QR code ninyo sa Loan Officer kapag magbabayad, para mabilis nilang makita ang account ninyo. Huwag itong i-post online.",
    },
  },
  {
    q: { en: "What are the branch hours and phone number?", fil: "Anong oras bukas ang branch at ano ang numero?" },
    a: {
      en: "Branch hours differ by branch. Please ask your Loan Officer or visit your branch to confirm them.",
      fil: "Magkakaiba ang oras ng bawat branch. Itanong po sa inyong Loan Officer o bumisita sa inyong branch para makasiguro.",
    },
  },
  {
    q: { en: "I forgot my password or cannot sign in.", fil: "Nakalimutan ko ang password o hindi ako makapag-sign in." },
    a: {
      en: "Please ask your Loan Officer or branch staff to reset it for you. They will give you a temporary password, and the app will ask you to choose a new one.",
      fil: "Humingi po ng tulong sa inyong Loan Officer o sa staff ng branch para ma-reset ito. Bibigyan nila kayo ng pansamantalang password, at hihilingin ng app na pumili kayo ng bago.",
    },
  },
] as const;
