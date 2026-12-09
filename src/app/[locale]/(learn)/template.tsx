/** Every move to another learner page brings the new screen in gently, so the change is seen. */
export default function LearnTemplate({ children }: { children: React.ReactNode }) {
  return <div className="nb-anim-page">{children}</div>;
}
