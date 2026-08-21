const Container = ({
  children,
  withPadding,
  style,
  className,
}: {
  children?: React.ReactNode
  withPadding?: boolean
  style?: React.CSSProperties
  className?: string
}) => {
  return (
    <div
      className={className}
      style={{
        width: 600,
        maxWidth: "100%",
        paddingRight: 10,
        paddingLeft: 10,
        paddingBottom: withPadding ? 20 : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  )
}

export default Container
