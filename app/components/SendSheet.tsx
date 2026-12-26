import { Spinner } from "./Spinner";
import { useEffect, useRef, useState } from "react";
import { encodeFunctionData, erc20Abi, formatUnits, isAddress } from "viem";
import { Sheet } from "./Sheet";
import { GasHelp } from "./GasHelp";
import { AssetSelect } from "./AssetSelect";
import { useWallet } from "../wallet/context";
import { NATIVE, TOKENS, explorerUrl, getChain, publicClient, tokenKey, type Token } from "../utils/chains";
import { errorMessage, pretty, toUnits } from "../utils/amount";

export function SendSheet({ balances, extraTokens, initial, onClose, onSent }:
  { balances: Record<string, bigint>; extraTokens: Token[]; initial?: Token; onClose(): void; onSent(): void }) {
  const wallet = useWallet();
  const [picked, setPicked] = useState(initial);
  const known = [...TOKENS, ...extraTokens];
  const token = picked ?? known.find((t) => (balances[tokenKey(t)] ?? 0n) > 0n) ?? TOKENS[1];
  const owned = known.filter((t) => (balances[tokenKey(t)] ?? 0n) > 0n || (picked && tokenKey(t) === tokenKey(picked)));
  if (picked && !owned.some((t) => tokenKey(t) === tokenKey(picked))) owned.push(picked);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<{ text: string; hash?: string; error?: boolean }>();
  const [busy, setBusy] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanError, setScanError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  // Use the browser's QR detector where it exists; Safari needs jsQR, loaded only then.
  useEffect(() => {
    if (!scanOpen) return;

    let stopped = false;
    let timer = 0;
    let stream: MediaStream | undefined;

    async function startScanner() {
      try {
        const Detector = (window as Window & {
          BarcodeDetector?: new (options: { formats: string[] }) => {
            detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
          };
        }).BarcodeDetector;

        if (!navigator.mediaDevices?.getUserMedia) {
          setScanError("Camera access is unavailable. Enter the address manually.");
          return;
        }

        let read: (video: HTMLVideoElement) => Promise<string | undefined>;
        if (Detector) {
          const detector = new Detector({ formats: ["qr_code"] });
          read = async (video) => (await detector.detect(video))[0]?.rawValue;
        } else {
          const { default: jsQR } = await import("jsqr");
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) throw new Error("Canvas unavailable");
          read = async (video) => {
            if (!video.videoWidth) return undefined;
            // Smaller frames keep decoding fast on phones.
            const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
            canvas.width = Math.round(video.videoWidth * scale);
            canvas.height = Math.round(video.videoHeight * scale);
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const image = context.getImageData(0, 0, canvas.width, canvas.height);
            return jsQR(image.data, image.width, image.height)?.data;
          };
        }
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" } }
        });

        if (stopped) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        const video = videoRef.current;
        if (!video) return;

        video.srcObject = stream;
        await video.play();

        const scan = async () => {
          if (stopped) return;
          try {
            const value = await read(video);
            if (stopped) return;
            if (value) {
              const address = value.match(/0x[a-fA-F0-9]{40}/)?.[0];
              if (address) {
                setTo(address);
                setScanOpen(false);
                setScanError("");
                return;
              }
              setScanError("That QR code does not contain a valid EVM wallet address.");
            }
          } catch {
            // Ignore individual camera frames that cannot be decoded.
          }
          if (!stopped) timer = window.setTimeout(scan, 200);
        };

        scan();
      } catch {
        setScanError("Could not access the camera. Allow camera permission or enter the address manually.");
      }
    }

    startScanner();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [scanOpen]);

  const balance = balances[tokenKey(token)];
  const gas = balances[`${token.chainId}:${NATIVE}`];
  const units = toUnits(amount, token.decimals);
  const recipient = to.trim();
  // Tokens sent to a token's own contract are usually lost for good.
  const toTokenContract = [token, ...known].some((t) =>
    t.chainId === token.chainId && t.address !== NATIVE && t.address.toLowerCase() === recipient.toLowerCase());
  const problem =
    recipient && !isAddress(recipient) ? "That is not a valid wallet address." :
    recipient && recipient.toLowerCase() === NATIVE ? "You cannot send to the empty address." :
    toTokenContract ? "That is a token contract, not a wallet. Use the recipient's wallet address." :
    amount && !units ? "Enter a valid amount." :
    units && balance !== undefined && units > balance ? `Not enough ${token.symbol}.` :
    gas === 0n ? `You need a little ${getChain(token.chainId).nativeCurrency.symbol} on ${getChain(token.chainId).name} for the network fee.` :
    undefined;
  const canSend = Boolean(units && isAddress(recipient) && !problem && balance !== undefined && !busy);

  async function setMax() {
    if (!balance) return;
    if (token.address !== NATIVE) return setAmount(formatUnits(balance, token.decimals));
    try {
      // Keep about five simple transfers' worth of gas back for the fee.
      const reserve = (await publicClient(token.chainId).getGasPrice()) * 105000n;
      if (balance <= reserve) return setStatus({ text: "Balance is too small to cover the network fee.", error: true });
      setAmount(formatUnits(balance - reserve, token.decimals));
    } catch {
      setStatus({ text: "Could not check the network fee. Try again.", error: true });
    }
  }

  async function send() {
    if (!canSend || !units || !isAddress(recipient)) return;
    setBusy(true);
    setPicked(token);
    setStatus({ text: "Confirm in the wallet window…" });
    let hash: `0x${string}` | undefined;
    try {
      hash = await wallet.sendTransaction(token.address === NATIVE
        ? { chainId: token.chainId, to: recipient, value: units }
        : { chainId: token.chainId, to: token.address, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [recipient, units] }) });
      setStatus({ text: "Sent. Waiting for confirmation…", hash });
      const receipt = await publicClient(token.chainId).waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error("The transaction failed on the network.");
      setStatus({ text: "Confirmed.", hash });
      setAmount("");
    } catch (error) {
      // Once there is a hash the money may have moved, so never suggest simply retrying.
      setStatus(hash
        ? { text: `Submitted, but not confirmed here. Check the explorer before sending again. ${errorMessage(error)}`, hash, error: true }
        : { text: errorMessage(error), error: true });
    } finally { setBusy(false); onSent(); }
  }

  return (
    <Sheet title="Send" onClose={onClose}>
      <label className="field">Asset</label>
      {owned.length === 0 && <p className="note">No assets to send yet.</p>}
      {owned.length > 0 && <AssetSelect tokens={owned} balances={balances} value={token} disabled={busy}
        onChange={(t) => { setPicked(t); setAmount(""); setStatus(undefined); }} />}
      <label className="field" htmlFor="send-to">To address</label>
      <div className="send-address-row">
        <input id="send-to" className="text-input" placeholder="0x…" autoComplete="off" spellCheck={false} value={to} disabled={busy} onChange={(e) => setTo(e.target.value)} />
        <button
          type="button"
          className="scan-button"
          disabled={busy}
          onClick={() => {
            setScanError("");
            setScanOpen(true);
          }}
        >
          Scan QR
        </button>
      </div>
      {scanOpen && (
        <div className="qr-scanner">
          <div className="qr-scanner-heading">
            <div>
              <strong>Scan recipient QR</strong>
              <span>Position the QR code inside the frame</span>
            </div>
            <button type="button" className="qr-scanner-close" aria-label="Close scanner"
              onClick={() => setScanOpen(false)}>×</button>
          </div>
          <div className="qr-camera-frame">
            <video ref={videoRef} className="qr-scanner-video" playsInline muted />
            <div className="qr-scan-guide" aria-hidden="true">
              <i className="corner top-left" />
              <i className="corner top-right" />
              <i className="corner bottom-left" />
              <i className="corner bottom-right" />
            </div>
          </div>
          <p className="qr-scanner-hint">Your camera scans the recipient's wallet address automatically.</p>
          {scanError && <p className="error">{scanError}</p>}
          <button type="button" className="secondary-button" onClick={() => setScanOpen(false)}>
            Close scanner
          </button>
        </div>
      )}
      {!scanOpen && scanError && <p className="error">{scanError}</p>}
      <label className="field" htmlFor="send-amount">Amount
        <span>Balance {balance === undefined ? "--" : pretty(balance, token.decimals)}
          {balance ? <button type="button" className="max-button" disabled={busy} onClick={setMax}>Max</button> : null}
        </span>
      </label>
      <input id="send-amount" className="text-input" inputMode="decimal" placeholder="0.0" value={amount} disabled={busy} onChange={(e) => setAmount(e.target.value)} />
      {problem && <p className="error">{problem}</p>}
      {gas === 0n && <GasHelp key={token.chainId} chainId={token.chainId} />}
      <button type="button" className="primary-button" disabled={!canSend} onClick={send}>{busy ? <Spinner label="Sending" /> : `Send ${token.symbol}`}</button>
      {status && <p className={status.error ? "error" : "note"} role="status">{status.text}{" "}
        {status.hash && <a href={explorerUrl(token.chainId, `tx/${status.hash}`)} target="_blank" rel="noreferrer">View</a>}</p>}
      <p className="note">Transfers cannot be reversed. Check the address and network.</p>
    </Sheet>
  );
}
