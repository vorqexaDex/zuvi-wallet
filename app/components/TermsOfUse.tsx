import { getPlatformFeeRate } from "../utils/runtime-config";

// Draft terms, not yet reviewed by a lawyer. Keep them true to what the code does:
// if data handling, fees or providers change, change this text and the date.
const UPDATED = "26 December 2026";

export function TermsOfUse() {
  const fee = getPlatformFeeRate();
  const sections: [string, string[]][] = [
    ["Agreement", [
      "These terms apply when you use Zuvi Wallet (\"Zuvi\", \"we\"). By creating or connecting a wallet, or using Zuvi, you agree to them. If you do not agree, do not use Zuvi.",
      "Zuvi is an early version still being tested. It may contain mistakes, stop working or change at any time."
    ]],
    ["Who can use Zuvi", [
      "You must be at least 18, or older if your local law requires it, and able to agree to a contract.",
      "You may not use Zuvi if you are under sanctions, or are in a country or region under comprehensive sanctions, or if using it is illegal where you are. Do not use a VPN or other tool to get around these limits."
    ]],
    ["What Zuvi is", [
      "Zuvi is software for a self-custody wallet. You control your wallet and approve your transactions. We do not hold your money, cannot move, freeze or reverse it, and do not act for you.",
      "Zuvi is not a bank, broker, dealer, exchange, custodian, money transmitter or investment adviser. Zuvi does not claim to be licensed or registered as any of these."
    ]],
    ["Your wallet and security", [
      "Wallets, sign-in and keys are provided through Privy. An imported private key is handed to Privy and is not saved by Zuvi.",
      "You are responsible for your login accounts, devices and private key. Never share your private key. We will never ask you for it. Anyone who has it can take your funds.",
      "If you lose access to your login and have no copy of your private key, your funds may be lost for good. We cannot promise any way to recover them.",
      "Removing a wallet only hides it in Zuvi. It does not delete the wallet or its funds."
    ]],
    ["Transactions", [
      "Blockchain transactions usually cannot be undone. Check the address, network, token and amount before you approve. Funds sent to the wrong place may be lost.",
      "Network fees go to the blockchain, not to Zuvi, and are not refunded when a transaction fails.",
      "Balances, prices, history and quotes come from other services. They can be late, incomplete or wrong."
    ]],
    ["Swaps and other services", [
      "Swaps and bridges are found through LI.FI and carried out by independent exchanges, bridges and smart contracts. Sign-in is provided by Privy. Their own terms apply, and we do not control them or guarantee their work.",
      fee > 0
        ? `Zuvi charges a service fee of ${+(fee * 100).toFixed(2)}% on swaps and bridges. It comes on top of network and provider fees. We may change it and will update these terms.`
        : "Zuvi currently charges no service fee on swaps and bridges. Network and provider fees still apply.",
      "Card purchases of crypto are made through independent payment providers, opened through Privy. Their prices, fees, identity checks and terms apply. Zuvi does not currently offer selling crypto for cash."
    ]],
    ["Risks", [
      "Crypto prices can change fast and you can lose everything. Smart contracts and bridges can fail or be attacked. Fake tokens and scam websites exist. Stablecoins can lose their value.",
      "A token appearing in Zuvi, including one marked verified by another service, is not our recommendation. Nothing in Zuvi is financial, legal or tax advice."
    ]],
    ["Your responsibilities", [
      "Follow the laws that apply to you and pay any taxes you owe.",
      "Do not use Zuvi for fraud, money laundering, financing terrorism, evading sanctions or any other illegal act. Do not attack, overload or misuse the service."
    ]],
    ["Your information", [
      "To work, Zuvi uses your login details through Privy and your public wallet address. If you are signed in, our database (Supabase) keeps your wallet names, pictures, removed wallets, asset choices and display settings. It also keeps your invite code and, if you joined through a friend's link, who invited you, and your referral wallet address. Half of Zuvi's swap fee goes to the person who invited you.",
      "Your wallet address is shared with services that read the blockchain, find swaps and load history, including Alchemy, LI.FI, Etherscan and Tatum. Our host (Vercel) and other services, including Google Fonts, may receive technical data such as your IP address. Some data is also saved in your browser.",
      "Blockchain records are public and permanent. We cannot delete them."
    ]],
    ["No warranty", [
      "Zuvi is provided \"as is\" and \"as available\", without any warranty, to the fullest extent the law allows."
    ]],
    ["Limit of our liability", [
      "To the fullest extent the law allows, we are not liable for lost funds, profits or data, or for indirect or consequential loss, including loss caused by other services, blockchains, hackers, your mistakes or lost access.",
      "Our total liability for all claims is limited to the greater of US$100 and the Zuvi fees you paid in the 12 months before the claim.",
      "You agree to cover claims, losses and costs caused by your breaking these terms or the law.",
      "Nothing here removes rights or liability that the law does not allow to be removed."
    ]],
    ["Changes and ending use", [
      "We may change these terms. The date below shows the latest version, and using Zuvi after a change means you accept it.",
      "You can stop using Zuvi at any time. We may limit or end access, for example for misuse or legal reasons. If you want to keep using your wallet elsewhere, export your private key now rather than later.",
      "If part of these terms cannot be enforced, the rest still applies."
    ]]
  ];

  return (
    <div className="card terms">
      {sections.map(([title, lines], i) => (
        <section key={title}>
          <h2>{i + 1}. {title}</h2>
          {lines.map((line) => <p key={line}>{line}</p>)}
        </section>
      ))}
      <p>Last updated {UPDATED}.</p>
    </div>
  );
}
