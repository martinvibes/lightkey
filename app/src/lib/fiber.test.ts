import assert from "node:assert/strict";
import { test } from "node:test";
import { peerAddress, peerId } from "./fiber";

// A node key and the peer id a Fiber v0.10.1 node reported for it in list_peers.
const PUBKEY = "03888dbd9362de068e5d32eaa4d653130ef5581268804a19bfe5e92b54e732d01c";
const PEER_ID = "Qmdog77BxRTFbX3PL9VpQV167PS6PGVYh3RAd7nq6LxV6L";

test("the peer id derived from a node key matches the one the node reports", () => {
  assert.equal(peerId(PUBKEY), PEER_ID);
});

test("a bare address gets the peer id, a full one is left alone", () => {
  assert.equal(peerAddress("/ip4/127.0.0.1/tcp/8238", PUBKEY), `/ip4/127.0.0.1/tcp/8238/p2p/${PEER_ID}`);
  assert.equal(peerAddress(`/ip4/10.0.0.5/tcp/8238/p2p/${PEER_ID}`, PUBKEY), `/ip4/10.0.0.5/tcp/8238/p2p/${PEER_ID}`);
});
