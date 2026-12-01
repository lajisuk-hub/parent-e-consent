// 부모님 브라우저가 동의서 PDF를 보관함에 직접 올리도록 1회용 허가를 내준다
// (서버를 거치면 4.5MB 한도에 걸리므로). 경로는 sub/<기관코드>/ 아래 PDF만.
import { handleUpload } from '@vercel/blob/client';
import { validCode, readInst } from '../../lib/store';

export const runtime = 'nodejs';

export async function POST(req) {
  const body = await req.json();
  try {
    const out = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const m = /^sub\/([a-z0-9]{4,12})\/[\w.-]+\.pdf$/.exec(pathname);
        if (!m || !validCode(m[1]) || !(await readInst(m[1]))) throw new Error('올릴 수 없는 파일이에요.');
        return {
          allowedContentTypes: ['application/pdf'],
          maximumSizeInBytes: 20 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
      onUploadCompleted: async () => {},
    });
    return Response.json(out);
  } catch (e) {
    return Response.json({ error: String(e?.message || e) }, { status: 400 });
  }
}
