package jspk;
import java.net.*; import java.util.*;
/** Finds speakers' hosts on the same Wi-Fi without typing anything. */
public final class Find {
  public static final int PORT = 8091;
  public static final class Found { public String name, host, key, id; public int port; public double seen; }
  public interface Seen { void found(Found f); }
  volatile boolean stop; DatagramSocket s;
  static List<InetAddress> targets() { List<InetAddress> l = new ArrayList<InetAddress>(); try { l.add(InetAddress.getByName("255.255.255.255")); for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) if (n.isUp() && !n.isLoopback()) for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getBroadcast() != null) l.add(a.getBroadcast()); } catch (Exception e) { } return l; }
  public static List<String> addresses() { List<String> l = new ArrayList<String>(); try { for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) if (n.isUp() && !n.isLoopback() && !n.getName().startsWith("rmnet") && !n.getName().startsWith("ccmni") && !n.getName().startsWith("tun") && !n.getName().startsWith("dummy")) for (InetAddress a : Collections.list(n.getInetAddresses())) if (a instanceof Inet4Address && !a.isLinkLocalAddress()) { if (n.getName().startsWith("wlan") || n.getName().startsWith("ap") || n.getName().startsWith("swlan")) l.add(0, a.getHostAddress()); else l.add(a.getHostAddress()); } } catch (Exception e) { } return l; }
  void send(String m) { try { byte[] b = m.getBytes("UTF-8"); for (InetAddress a : targets()) try { s.send(new DatagramPacket(b, b.length, a, PORT)); } catch (Exception e) { } } catch (Exception e) { } }
  void open() throws Exception { s = new DatagramSocket(null); s.setReuseAddress(true); s.setBroadcast(true); s.bind(new InetSocketAddress(PORT)); }
  /** Announce a host every second. */
  public void announce(final String name, final int port, final String key, final String id) { StreamLink.run("announce", new Runnable() { public void run() { try { s = new DatagramSocket(); s.setBroadcast(true); while (!stop) { send("JSPK1{\"name\":" + J.q(name) + ",\"port\":" + port + ",\"k\":" + J.q(key) + ",\"id\":" + J.q(id) + "}"); Thread.sleep(1000); } } catch (Exception e) { } } }); }
  public void look(final Seen w) { StreamLink.run("look", new Runnable() { public void run() { while (!stop) try { open(); byte[] b = new byte[1024]; while (!stop) { DatagramPacket p = new DatagramPacket(b, b.length); s.receive(p); String m = new String(b, 0, p.getLength(), "UTF-8"); if (!m.startsWith("JSPK1")) continue; Found f = new Found(); f.name = J.str(m, "name"); f.key = J.str(m, "k"); f.id = J.str(m, "id"); Double pt = J.num(m, "port"); if (f.name == null || f.key == null || f.id == null || pt == null || pt < 1 || pt > 65535) continue; if (f.name.length() > 40) f.name = f.name.substring(0, 40); f.port = pt.intValue(); f.host = p.getAddress().getHostAddress(); f.seen = J.now(); w.found(f); } } catch (Exception e) { try { Thread.sleep(1000); } catch (InterruptedException x) { } } } }); }
  public void stop() { stop = true; if (s != null) s.close(); }
}
