import video from "./assets/proto-demo.mp4";

export default function Protocol() {
  return (
    <>
      <a href="https://fe-protocol.netlify.app/lend">Protocol</a> explores a
      novel approach to liquidation protection, allowing borrowers to hedge
      their collateral exposure through automated perpetual positions.
      <video src={video} controls playsInline />
      <p>
        Imagine if Aave gave borrowers the ability to offset their net
        collateral exposure with a perp position at the contract level.
        Borrowers could rest easier knowing that if the value of their
        collateral dropped significantly overnight, an automated system could
        open an equivalently sized short position on their behalf, offsetting
        their negative spot exposure in a declining market.
      </p>
      <p>
        With <a href="https://fe-protocol.netlify.app/lend">Protocol</a>, I
        explore what such a mechanism could look like. Hyperliquid's
        architecture links HyperEVM and HyperCore through precompiles, opening
        the door to novel applications that leverage Core products while
        remaining EVM compatible.
      </p>
      <p>
        When taking out a loan, users can allocate a portion of their borrowed
        assets to their HyperCore account. They then configure a trigger that
        determines when a short hedge should be opened to offset their EVM spot
        collateral exposure.
      </p>
      <p>
        The protocol evaluates a borrower's collateral holistically across EVM
        spot, Core spot, and Core perp positions. As a result, unrealized losses
        on spot holdings can be offset by gains from open short positions in the
        Core perps account.
      </p>
      <p>
        <a href="https://fe-protocol.netlify.app/lend">Protocol</a> currently
        exists on HyperEVM/Core testnet.
      </p>
      <p>
        All code is public:{" "}
        <a href="https://github.com/CantaloupeBob/protocol">Contracts</a>
        {" · "}
        <a href="https://github.com/CantaloupeBob/fe-protocol">Frontend</a>
        {" · "}
        <a href="https://github.com/CantaloupeBob/be-protocol">Backend</a>
        {" · "}
        <a href="https://github.com/CantaloupeBob/api-protocol">API</a>
      </p>
    </>
  );
}
