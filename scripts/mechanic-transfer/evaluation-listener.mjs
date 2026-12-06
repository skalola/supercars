/** Confirm that this process launched the listener before sending any qualification inputs. */
export async function ownsEvaluationListener(baseUrl, nonce) {
  const response = await fetch(new URL("/.well-known/scd-evaluation-listener", baseUrl), {
    signal: AbortSignal.timeout(3000),
  });
  return response.ok && (await response.text()) === nonce;
}
