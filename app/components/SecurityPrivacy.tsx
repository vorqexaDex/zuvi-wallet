// Keep this true to what the code does: if data handling or providers change,
// change this text, the Terms of Use data section and the date.
const UPDATED = "26 December 2026";

const SECTIONS: [string, string[]][] = [
  ["Stay safe", [
    "Never share your private key or login codes. Zuvi will never ask for them. Anyone who asks is trying to steal from you.",
    "Protect the email, Google or X account you sign in with. Use a strong password and two-step verification.",
    "Check the website address before you sign in.",
    "Check the address, network and amount before you approve. Send a small amount first.",
    "Be careful with tokens you did not expect and links that promise free money.",
    "Sign out on shared devices."
  ]],
  ["How your wallet is protected", [
    "You control your wallet. Sign-in and keys are handled by Privy. Zuvi's servers do not store your private key.",
    "Exporting your private key happens inside Privy's window. An imported key is handed to Privy.",
    "Privy asks you to confirm transactions before they are signed.",
    "If you buy crypto by card, your payment and identity details go to the payment provider, not to Zuvi.",
    "No app or device is completely secure, so we cannot promise your funds will never be at risk."
  ]],
  ["What we keep", [
    "If you are signed in, our database (Supabase) keeps your wallet names, profile pictures, removed wallets, asset choices, theme and hide balance setting, linked to your Privy user ID, so they follow you between devices. We also keep your invite code and, if you joined through a friend's link, who invited you, and your referral wallet address. Half of Zuvi's swap fee goes to the person who invited you.",
    "Your browser also saves some of this, plus your wallet address and recent balances and prices, so the app loads faster.",
    "Zuvi's own code has no advertising or analytics trackers. Privy and other services may use their own browser storage."
  ]],
  ["Who else receives data", [
    "Privy: your login details, to sign you in and run your wallet.",
    "Supabase: the settings and pictures listed above.",
    "Alchemy and public network servers: your wallet address and transactions, to read balances and send.",
    "LI.FI: your wallet address, tokens and amounts, to find and run swaps.",
    "Etherscan and Tatum: your wallet address, to load your history.",
    "Vercel, our host, Google Fonts and token image hosts: technical data such as your IP address.",
    "These companies have their own privacy policies and may handle data in other countries. We do not sell your data."
  ]],
  ["Camera", [
    "The camera is used only when you scan a QR code. The picture is read on your device and Zuvi does not upload or save it."
  ]],
  ["Your choices", [
    "You can change your wallet name or remove your picture at any time in Manage account.",
    "Clearing your browser data removes what is saved on that device, not what is in our database. There is no button yet to delete your saved account data.",
    "Removing a wallet hides it. It does not delete the wallet, your saved data or anything on the blockchain.",
    "Blockchain records are public and permanent. Anyone can see an address and its transactions, and we cannot delete them."
  ]]
];

export function SecurityPrivacy() {
  return (
    <div className="card terms">
      {SECTIONS.map(([title, lines]) => (
        <section key={title}>
          <h2>{title}</h2>
          {lines.map((line) => <p key={line}>{line}</p>)}
        </section>
      ))}
      <p>Last updated {UPDATED}.</p>
    </div>
  );
}
