const CODE = /^([A-Za-z]+)(\d+)$/;

export function isUpward(before: string, after: string): boolean {
  const [b, a] = [CODE.exec(before), CODE.exec(after)];
  return Boolean(b && a && b[1].toUpperCase() === a[1].toUpperCase() && Number(a[2]) > Number(b[2]));
}
