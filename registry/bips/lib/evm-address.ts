/**
 * Checks for EVM addresses (Ethereum, Base, Arbitrum and the rest): their shape, the EIP-55
 * checksum written into their capitals, and addresses made to look like one you know.
 */

const ADDRESS = /^0x[0-9a-fA-F]{40}$/

export type AddressStatus = "empty" | "incomplete" | "invalid" | "bad-checksum" | "valid"

/**
 * Where an address stands. An address in one case carries no checksum and passes on its shape;
 * one with mixed capitals has to match, which catches a mistyped or damaged character.
 */
export function checkAddress(text: string): AddressStatus {
  const address = text.trim()
  if (address === "") return "empty"
  if (!ADDRESS.test(address)) return /^0(x[0-9a-fA-F]{0,39})?$/i.test(address) ? "incomplete" : "invalid"
  const digits = address.slice(2)
  if (digits === digits.toLowerCase() || digits === digits.toUpperCase()) return "valid"
  return toChecksumAddress(address) === address ? "valid" : "bad-checksum"
}

/** Writes an address with its EIP-55 capitals: the form wallets show and check. */
export function toChecksumAddress(address: string): string {
  const digits = address.trim().slice(2).toLowerCase()
  if (!/^[0-9a-f]{40}$/.test(digits)) throw new Error(`Not an address: "${address}"`)
  const hash = keccak256(Uint8Array.from(digits, (character) => character.charCodeAt(0)))
  return `0x${Array.from(digits, (character, index) => {
    const nibble = index % 2 === 0 ? hash[index >> 1] >> 4 : hash[index >> 1] & 15
    return nibble >= 8 ? character.toUpperCase() : character
  }).join("")}`
}

/** True when two addresses are the same one, whatever their capitals. */
export function isSameAddress(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

/**
 * True for two different addresses that start and end alike. Scammers send dust from an address
 * like that, so it sits in the history waiting to be copied. Three characters at each end match
 * by chance once in 16 million pairs.
 */
export function isLookalike(a: string, b: string, characters = 3): boolean {
  const left = a.trim().toLowerCase()
  const right = b.trim().toLowerCase()
  if (left === right || !ADDRESS.test(left) || !ADDRESS.test(right)) return false
  return (
    left.slice(2, 2 + characters) === right.slice(2, 2 + characters) &&
    left.slice(-characters) === right.slice(-characters)
  )
}

/** An address in groups of four, "0x" kept with the first: easier to compare by eye. */
export function groupAddress(address: string): string[] {
  const text = address.trim()
  return [text.slice(0, 6), ...(text.slice(6).match(/.{1,4}/g) ?? [])]
}

// ─── Keccak-256 ─────────────────────────────────────────────────────────────
// The hash EIP-55 uses, in full so the component needs no crypto package. It checks typing
// mistakes, not secrets, and hashes 40 bytes at a time: plain and small beats fast here.

const RATE = 136
const LANE = BigInt(64)
const LANE_MASK = (BigInt(1) << LANE) - BigInt(1)

function rotate(lane: bigint, by: number) {
  const shift = BigInt(by % 64)
  return ((lane << shift) | (lane >> (LANE - shift))) & LANE_MASK
}

function keccak256(message: Uint8Array): number[] {
  const padded = new Uint8Array(Math.ceil((message.length + 1) / RATE) * RATE)
  padded.set(message)
  padded[message.length] = 0x01
  padded[padded.length - 1] |= 0x80

  // Twenty-five 64-bit lanes, at x + 5y.
  const lanes = Array.from({ length: 25 }, () => BigInt(0))
  for (let block = 0; block < padded.length; block += RATE) {
    for (let index = 0; index < RATE; index++) {
      lanes[index >> 3] ^= BigInt(padded[block + index]) << BigInt(8 * (index % 8))
    }
    permute(lanes)
  }
  return Array.from({ length: 32 }, (_, index) => Number((lanes[index >> 3] >> BigInt(8 * (index % 8))) & BigInt(255)))
}

/** Keccak-f[1600]: 24 rounds of θ, ρ and π, χ, then ι, whose constants come from a shift register. */
function permute(lanes: bigint[]) {
  let register = 1
  for (let round = 0; round < 24; round++) {
    const columns = [0, 1, 2, 3, 4].map((x) => lanes[x] ^ lanes[x + 5] ^ lanes[x + 10] ^ lanes[x + 15] ^ lanes[x + 20])
    for (let x = 0; x < 5; x++) {
      const mix = columns[(x + 4) % 5] ^ rotate(columns[(x + 1) % 5], 1)
      for (let y = 0; y < 25; y += 5) lanes[x + y] ^= mix
    }

    let x = 1
    let y = 0
    let current = lanes[1]
    for (let step = 0; step < 24; step++) {
      ;[x, y] = [y, (2 * x + 3 * y) % 5]
      const next = lanes[x + 5 * y]
      lanes[x + 5 * y] = rotate(current, ((step + 1) * (step + 2)) / 2)
      current = next
    }

    for (let row = 0; row < 25; row += 5) {
      const before = lanes.slice(row, row + 5)
      for (let column = 0; column < 5; column++) {
        lanes[row + column] = before[column] ^ (~before[(column + 1) % 5] & LANE_MASK & before[(column + 2) % 5])
      }
    }

    for (let bit = 0; bit < 7; bit++) {
      register = ((register << 1) ^ ((register >> 7) * 0x71)) % 256
      if (register & 2) lanes[0] ^= BigInt(1) << BigInt((1 << bit) - 1)
    }
  }
}
