import Link from 'next/link'

/** 与「标识不存在」共用同一页：不区分非法标识、已删除与无权查看的草稿。 */
export default function PostNotFound() {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col items-start gap-3 rounded-lg border border-dashed border-border p-6">
      <h1 className="text-xl font-semibold">帖子不存在或已删除</h1>
      <p className="text-sm text-muted-foreground">它可能已被作者删除，或链接里的编号有误。</p>
      <Link
        href="/posts"
        className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        回到攻略列表
      </Link>
    </section>
  )
}
