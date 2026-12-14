import { hash, type Options, verify } from '@node-rs/argon2';

// Tham số Argon2id theo khuyến nghị OWASP (docs/SECURITY.md §2): m = 19 MiB, t = 2, p = 1.
// Hash lưu dạng PHC (`$argon2id$v=19$m=19456,t=2,p=1$...`), không phụ thuộc thư viện (ADR-050).
// Không truyền `algorithm`: Argon2id là mặc định của @node-rs/argon2, còn enum `Algorithm` là
// `const enum` không dùng được với `verbatimModuleSyntax`. Test khẳng định tiền tố `$argon2id$`.
const hashOptions: Options = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

/** Hash mật khẩu tài khoản hoặc mật khẩu link bằng Argon2id. */
export function hashPassword(password: string): Promise<string> {
  return hash(password, hashOptions);
}

// Hash giả, sinh một lần khi cần, để `verifyPassword(null, …)` tốn thời gian như verify thật.
let dummyHash: Promise<string> | undefined;

/**
 * So khớp mật khẩu với hash. `hash = null` (email không tồn tại, hoặc tài khoản chỉ có Google)
 * vẫn chạy một lần verify với hash giả rồi trả `false`, để thời gian phản hồi không tiết lộ
 * email có tồn tại hay không.
 */
export async function verifyPassword(
  passwordHash: string | null,
  password: string,
): Promise<boolean> {
  if (passwordHash === null) {
    dummyHash ??= hashPassword('dummy-password-for-timing-equalization');
    await verify(await dummyHash, password);
    return false;
  }
  try {
    return await verify(passwordHash, password);
  } catch {
    // Hash hỏng hoặc sai định dạng trong DB: coi như sai mật khẩu, không để lộ lỗi nội bộ.
    return false;
  }
}
