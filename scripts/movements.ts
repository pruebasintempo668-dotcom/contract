import { network } from "hardhat";

async function main() {
  const { ethers } = await network.getOrCreate();

  //  DIRECCIONES 
  const TOKEN_ADDRESS  = "0x83c7bE4DF861Cb79eC0f67539453D5Aa6A5f029d";
  const NFT_ADDRESS    = "0x83a9B49521Eea01cFEF2C3Acd0aD4621d680BFd9";
  const ESCROW_ADDRESS = "0xfAbD84cccd208E0bd53cfA6022d74907b2790dDe";

  const [, , , , buyer, seller] = await ethers.getSigners();

  const token  = await ethers.getContractAt("COPToken",      TOKEN_ADDRESS);
  const escrow = await ethers.getContractAt("VehicleEscrow", ESCROW_ADDRESS);
  const nft    = await ethers.getContractAt("VehicleNFT",    NFT_ADDRESS);
  const dec    = Number(await token.decimals());

  const fmt = (v: bigint) => ethers.formatUnits(v, dec);

  const label = (addr: string): string => {
    const map: Record<string, string> = {
      [buyer.address.toLowerCase()]:          "COMPRADOR",
      [seller.address.toLowerCase()]:         "VENDEDOR",
      [ESCROW_ADDRESS.toLowerCase()]:         "ESCROW",
      [NFT_ADDRESS.toLowerCase()]:            "NFT",
      [ethers.ZeroAddress.toLowerCase()]:     "MINT/BURN",
    };
    return map[addr.toLowerCase()] ?? addr.slice(0, 10) + "…";
  };

  // ── RANGO DE BLOQUES: desde el deploy hasta el bloque actual ───
  const FROM_BLOCK = 0;   // ajusta al bloque de deploy si lo conoces
  const toBlock    = await ethers.provider.getBlockNumber();

  console.log(`\nConsultando bloques 0 → ${toBlock}`);
  console.log(`Comprador : ${buyer.address}`);
  console.log(`Vendedor  : ${seller.address}\n`);


  // 1. TRANSFERENCIAS ERC-20 (todos los movimientos de tokens)
  console.log(" [1] Transferencias de tokens COP");

  const erc20Transfers = await token.queryFilter(
    token.filters.Transfer(),
    FROM_BLOCK,
    toBlock,
  );

  for (const ev of erc20Transfers) {
    const { from, to, value } = ev.args as any;
    const block = await ethers.provider.getBlock(ev.blockNumber);
    const ts    = block ? new Date(block.timestamp * 1000).toISOString() : "-";

    console.log(`\n  ${label(from).padEnd(12)} ──→  ${label(to)}`);
    console.log(`  Monto   : ${fmt(value)} COP`);
    console.log(`  Bloque  : ${ev.blockNumber}  (${ts})`);
    console.log(`  TX      : ${ev.transactionHash}`);
  }

  // 2. EVENTOS DEL CONTRATO ESCROW

  console.log("\n Eventos Escrow ");

  const escrowEventNames = [
    "EscrowCreated",
    "FundsDeposited",
    "DeliveryConfirmed",
    "FundsReleased",
  ] as const;  // <-- as const para que TS infiera el tipo literal de cada string

  for (const evtName of escrowEventNames) {
    try {
      // Cast explícito a any solo en el acceso al filtro
      const filterFn = (escrow.filters as any)[evtName];
      if (!filterFn) continue;

      const logs = await escrow.queryFilter(
        filterFn(),
        FROM_BLOCK,
        toBlock,
      );

      for (const log of logs) {
        const args  = (log as any).args;
        const block = await ethers.provider.getBlock(log.blockNumber);
        const ts    = block ? new Date(block.timestamp * 1000).toISOString() : "-";

        console.log(`\n  ● ${evtName}`);
        console.log(`    escrowId : ${args.id?.toString() ?? "-"}`);
        if (args.buyer)  console.log(`    buyer    : ${label(args.buyer)}`);
        if (args.seller) console.log(`    seller   : ${label(args.seller)}`);
        if (args.amount) console.log(`    monto    : ${fmt(args.amount)} COP`);
        console.log(`    bloque   : ${log.blockNumber}  (${ts})`);
        console.log(`    tx       : ${log.transactionHash}`);
      }
    } catch (e) {
      console.log(`  (evento ${evtName} no encontrado en ABI)`);
    }
  }


  // 3. TRANSFERENCIAS ERC-721 (mint de NFT)

  console.log("\n NFT — certificados de propiedad ");

  const nftTransfers = await nft.queryFilter(
    nft.filters.Transfer(),
    FROM_BLOCK,
    toBlock,
  );

  for (const ev of nftTransfers) {
    const { from, to, tokenId } = ev.args as any;
    const block = await ethers.provider.getBlock(ev.blockNumber);
    const ts    = block ? new Date(block.timestamp * 1000).toISOString() : "-";

    console.log(`\n  ● NFT #${tokenId.toString()}`);
    console.log(`    de      : ${label(from)}  (${from})`);
    console.log(`    hacia   : ${label(to)}  (${to})`);
    console.log(`    bloque  : ${ev.blockNumber}  (${ts})`);
    console.log(`    tx      : ${ev.transactionHash}`);

    try {
      const cert = await nft.getCertificate(tokenId);
      console.log(`    placa   : ${cert.placa}`);
      console.log(`    VIN     : ${cert.vin}`);
      console.log(`    chasis  : ${cert.chasis}`);
      console.log(`    motor   : ${cert.motor}`);
      console.log(`    monto   : ${fmt(cert.monto)} COP`);
    } catch {
      // token sin certificado o quemado
    }
  }


  // 4. BALANCES ACTUALES
  console.log("\n  Balances actuales ");

  const bBuyer  = await token.balanceOf(buyer.address);
  const bSeller = await token.balanceOf(seller.address);
  const bEscrow = await token.balanceOf(ESCROW_ADDRESS);

  console.log(`  COMPRADOR : ${fmt(bBuyer).padStart(16)} COP`);
  console.log(`  VENDEDOR  : ${fmt(bSeller).padStart(16)} COP`);
  console.log(`  ESCROW    : ${fmt(bEscrow).padStart(16)} COP  ← debe ser 0 si se liberaron todos los fondos  en los contratos`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});