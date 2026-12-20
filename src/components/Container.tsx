const Container = ({
  children,
  wide,
}: {
  children?: React.ReactNode
  wide?: boolean
}) => (
  <main className="page" data-wide={wide || undefined}>
    {children}
  </main>
)

export default Container
