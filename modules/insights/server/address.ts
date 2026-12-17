import { isIP } from "node:net";

const V4_BLOCKED = ["0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16", "172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24", "192.168.0.0/16",
  "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/4", "240.0.0.0/4", "255.255.255.255/32"];

const v4Number = (ip: string) => ip.split(".").reduce((n, part) => n * 256 + Number(part), 0);
const inside = (ip: number, cidr: string) => {
  const [base, bits] = cidr.split("/");
  const size = 2 ** (32 - Number(bits));
  return Math.floor(ip / size) === Math.floor(v4Number(base) / size);
};

/** The eight 16-bit groups of an IPv6 address, with a trailing dotted IPv4 part turned into two groups. */
export function groupsOf(ip: string): number[] | null {
  let text = ip.split("%")[0];
  const tail = /(\d+\.\d+\.\d+\.\d+)$/.exec(text)?.[1];
  if (tail) {
    const n = v4Number(tail);
    text = text.slice(0, -tail.length) + `${(n >>> 16).toString(16)}:${(n & 0xffff).toString(16)}`;
  }
  const [head, rest, extra] = text.split("::");
  if (extra !== undefined) return null;
  const left = head ? head.split(":") : [], right = rest ? rest.split(":") : [];
  const fill = rest === undefined ? 0 : 8 - left.length - right.length;
  const groups = [...left, ...Array<string>(Math.max(fill, 0)).fill("0"), ...right].map((g) => parseInt(g, 16));
  return groups.length === 8 && groups.every((g) => g >= 0 && g <= 0xffff) ? groups : null;
}

const zeros = (g: number[], from: number, to: number) => g.slice(from, to).every((x) => x === 0);

function publicV6(g: number[]): boolean {
  const [a, b, c] = g;
  const blocked = zeros(g, 0, 6)
    || (zeros(g, 0, 5) && g[5] === 0xffff)
    || (a === 0x64 && b === 0xff9b && (zeros(g, 2, 6) || c === 1))
    || a === 0x2002
    || (a === 0x2001 && (b === 0 || b === 0xdb8))
    || (a & 0xfe00) === 0xfc00 || (a & 0xffc0) === 0xfe80 || (a & 0xff00) === 0xff00
    || (a === 0x100 && zeros(g, 1, 4));
  return !blocked;
}

/** True only for an address that is a public unicast address. Every IPv6 form that carries an IPv4 address or a tunnel is refused. */
export function publicAddress(address: string): boolean {
  const ip = address.replace(/^\[|\]$/g, "");
  const kind = isIP(ip);
  if (kind === 4) return !V4_BLOCKED.some((cidr) => inside(v4Number(ip), cidr));
  const groups = kind === 6 ? groupsOf(ip) : null;
  return groups !== null && publicV6(groups);
}
