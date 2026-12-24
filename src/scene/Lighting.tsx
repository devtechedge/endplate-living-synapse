export function Lighting() {
  return (
    <>
      <ambientLight intensity={0.16} color="#ffd6c4" />
      <hemisphereLight args={["#ffb99a", "#1a0a0c", 0.3]} />
      {/* Warm key from upper left, echoing the Cycles hero light */}
      <directionalLight position={[-6.2, 6.4, 6.8]} intensity={2.0} color="#ffc18a" />
      {/* Cool cyan rim from back right */}
      <directionalLight position={[6.2, 3.8, -5.2]} intensity={1.55} color="#6fd6ff" />
      {/* Soft camera-side fill */}
      <directionalLight position={[0.5, -1.5, 9.5]} intensity={0.26} color="#ffd9c8" />
      {/* Red bounce from the muscle below */}
      <directionalLight position={[1.0, -4.2, 4.5]} intensity={0.36} color="#ff6a58" />
    </>
  );
}
