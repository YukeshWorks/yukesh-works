// Reads whatever this PC is playing (WASAPI loopback) and writes it to stdout. Commands arrive on stdin.
using System; using System.IO; using System.Runtime.InteropServices; using System.Threading;
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator { }
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { [PreserveSig] int EnumAudioEndpoints(int f, int m, out IMMDeviceCollection c); [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice d); }
[ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceCollection { [PreserveSig] int GetCount(out int n); [PreserveSig] int Item(int i, out IMMDevice d); }
[StructLayout(LayoutKind.Sequential)] struct PropKey { public Guid f; public int id; }
[StructLayout(LayoutKind.Sequential)] struct PropVar { public ushort vt, a, b, c; public IntPtr p, q; }
[ComImport, Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPropertyStore { [PreserveSig] int GetCount(out int n); [PreserveSig] int GetAt(int i, out PropKey k); [PreserveSig] int GetValue(ref PropKey k, out PropVar v); }
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { [PreserveSig] int Activate(ref Guid iid, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); [PreserveSig] int OpenPropertyStore(int a, out IPropertyStore p); [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id); }
[ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioClient { [PreserveSig] int Initialize(int share, int flags, long dur, long per, IntPtr fmt, IntPtr g); [PreserveSig] int GetBufferSize(out int n); [PreserveSig] int GetStreamLatency(out long l); [PreserveSig] int GetCurrentPadding(out int p); [PreserveSig] int IsFormatSupported(int s, IntPtr f, out IntPtr c); [PreserveSig] int GetMixFormat(out IntPtr f); [PreserveSig] int GetDevicePeriod(out long a, out long b); [PreserveSig] int Start(); [PreserveSig] int Stop(); [PreserveSig] int Reset(); [PreserveSig] int SetEventHandle(IntPtr h); [PreserveSig] int GetService(ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
[StructLayout(LayoutKind.Sequential)] struct ClientProps { public int size, offload, category, options; }
[ComImport, Guid("726778CD-F60A-4eda-82DE-E47610CD78AA"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioClient2 { [PreserveSig] int Initialize(int share, int flags, long dur, long per, IntPtr fmt, IntPtr g); [PreserveSig] int GetBufferSize(out int n); [PreserveSig] int GetStreamLatency(out long l); [PreserveSig] int GetCurrentPadding(out int p); [PreserveSig] int IsFormatSupported(int s, IntPtr f, out IntPtr c); [PreserveSig] int GetMixFormat(out IntPtr f); [PreserveSig] int GetDevicePeriod(out long a, out long b); [PreserveSig] int Start(); [PreserveSig] int Stop(); [PreserveSig] int Reset(); [PreserveSig] int SetEventHandle(IntPtr h); [PreserveSig] int GetService(ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object o); [PreserveSig] int IsOffloadCapable(int c, out int o); [PreserveSig] int SetClientProperties(ref ClientProps p); }
[ComImport, Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioCaptureClient { [PreserveSig] int GetBuffer(out IntPtr d, out int n, out int flags, out long pos, out long qpc); [PreserveSig] int ReleaseBuffer(int n); [PreserveSig] int GetNextPacketSize(out int n); }
[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume { [PreserveSig] int a(IntPtr p); [PreserveSig] int b(IntPtr p); [PreserveSig] int c(out int n); [PreserveSig] int d(float f, IntPtr g); [PreserveSig] int e(float f, IntPtr g); [PreserveSig] int f(out float v); [PreserveSig] int g(out float v); [PreserveSig] int h(int c, float v, IntPtr g); [PreserveSig] int i(int c, float v, IntPtr g); [PreserveSig] int j(int c, out float v); [PreserveSig] int k(int c, out float v); [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool m, IntPtr g); [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m); }
static class SoundTap {
  [DllImport("user32.dll")] static extern void keybd_event(byte k, byte s, int f, UIntPtr x);
  static string last; static volatile bool wantMute, quit; static bool mic;
  static void Check(int hr) { if (hr < 0) Marshal.ThrowExceptionForHR(hr); }
  static T Get<T>(IMMDevice d) { Guid g = typeof(T).GUID; object o; Check(d.Activate(ref g, 23, IntPtr.Zero, out o)); return (T)o; }
  static void Key(byte k) { keybd_event(k, 0, 1, UIntPtr.Zero); keybd_event(k, 0, 3, UIntPtr.Zero); }
  static string Name(IMMDevice d) { try { IPropertyStore s; if (d.OpenPropertyStore(0, out s) < 0) return ""; var k = new PropKey { f = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"), id = 14 }; PropVar v; if (s.GetValue(ref k, out v) < 0 || v.vt != 31) return ""; return Marshal.PtrToStringUni(v.p); } catch { return ""; } }
  static bool Fake(string n) { n = n.ToLower(); return n.Contains("virtual") || n.Contains("audiorelay") || n.Contains("stereo mix"); }
  static IMMDevice PickMic(IMMDeviceEnumerator en) { // the real microphone, not a virtual one
    IMMDevice d; if (en.GetDefaultAudioEndpoint(1, 0, out d) >= 0 && !Fake(Name(d))) return d;
    IMMDeviceCollection c; Check(en.EnumAudioEndpoints(1, 1, out c)); int n; c.GetCount(out n);
    for (int i = 0; i < n; i++) { if (c.Item(i, out d) >= 0 && !Fake(Name(d))) return d; }
    throw new Exception("No microphone found");
  }
  [MTAThread] static void Main(string[] args) {
    mic = args.Length > 0 && args[0] == "mic";
    var t = new Thread(() => { string l; while ((l = Console.In.ReadLine()) != null) { if (l == "mute") wantMute = true; else if (l == "unmute") wantMute = false; else if (l == "play") Key(0xB3); else if (l == "next") Key(0xB0); } quit = true; });
    t.IsBackground = true; t.Start();
    var o = new BinaryWriter(new BufferedStream(Console.OpenStandardOutput(), 65536));
    while (!quit) { try { Run(o); } catch (IOException) { return; } catch (Exception e) { if (e.Message != last) Console.Error.WriteLine(last = e.Message); } if (!quit) Thread.Sleep(700); }
  }
  static void Run(BinaryWriter o) {
    var en = (IMMDeviceEnumerator)new MMDeviceEnumerator(); IMMDevice dev; if (mic) dev = PickMic(en); else Check(en.GetDefaultAudioEndpoint(0, 1, out dev)); string id; dev.GetId(out id);
    var vol = mic ? null : Get<IAudioEndpointVolume>(dev); var ac = Get<IAudioClient>(dev); bool muted = false;
    string raw = ""; // noise cancelling keeps only voices, so ask for the plain microphone
    if (mic) { try { var p2 = new ClientProps { size = 16, options = 1 }; int hr = ((IAudioClient2)ac).SetClientProperties(ref p2); raw = hr >= 0 ? ", plain" : ", filtered"; } catch { raw = ", filtered"; } }
    IntPtr f; Check(ac.GetMixFormat(out f));
    int tag = (ushort)Marshal.ReadInt16(f, 0), ch = Marshal.ReadInt16(f, 2), rate = Marshal.ReadInt32(f, 4), bits = Marshal.ReadInt16(f, 14);
    bool flt = tag == 3 || (tag == 0xFFFE && Marshal.ReadInt32(f, 24) == 3);
    if (!(flt && bits == 32) && bits != 16) throw new Exception("Unsupported sound format");
    Check(ac.Initialize(0, mic ? 0 : 0x20000, 2000000, 0, f, IntPtr.Zero)); Guid g = typeof(IAudioCaptureClient).GUID; object s; Check(ac.GetService(ref g, out s)); var cap = (IAudioCaptureClient)s; Check(ac.Start());
    Console.Error.WriteLine((mic ? "Microphone: " + Name(dev) + ", " : "Listening: ") + rate + " Hz, " + ch + " channels" + raw);
    int size = rate / 20, n = 0; var pcm = new byte[size * 4]; long at = 0; float[] fb = new float[0]; short[] sb = new short[0]; int tick = 0;
    try {
      while (!quit) {
        Thread.Sleep(8);
        if (!mic && tick % 12 == 0) { if (wantMute) { bool was; vol.GetMute(out was); if (!was) { vol.SetMute(true, IntPtr.Zero); muted = true; } } else if (muted) { vol.SetMute(false, IntPtr.Zero); muted = false; } } // checked ten times a second: a volume key would unmute it and cause an echo
        if (++tick % 100 == 0 && !mic) { IMMDevice d2; string id2; if (en.GetDefaultAudioEndpoint(0, 1, out d2) < 0) return; d2.GetId(out id2); if (id2 != id) return; }
        int p; Check(cap.GetNextPacketSize(out p));
        while (p > 0) {
          IntPtr d; int c, fl; long pos, q; Check(cap.GetBuffer(out d, out c, out fl, out pos, out q)); int m = c * ch; bool silent = (fl & 2) != 0;
          if (!silent) { if (flt) { if (fb.Length < m) fb = new float[m]; Marshal.Copy(d, fb, 0, m); } else { if (sb.Length < m) sb = new short[m]; Marshal.Copy(d, sb, 0, m); } }
          for (int i = 0; i < c; i++) {
            if (n == 0) at = q + (long)i * 10000000 / rate;
            for (int e = 0; e < 2; e++) { int x = i * ch + (ch > 1 ? e : 0); short v = 0; if (!silent) v = flt ? (short)(Math.Max(-1f, Math.Min(1f, fb[x])) * 32767) : sb[x]; pcm[n * 4 + e * 2] = (byte)v; pcm[n * 4 + e * 2 + 1] = (byte)(v >> 8); }
            if (++n == size) { o.Write(pcm.Length); o.Write(at); o.Write(rate); o.Write(pcm); o.Flush(); n = 0; }
          }
          Check(cap.ReleaseBuffer(c)); Check(cap.GetNextPacketSize(out p));
        }
      }
    } finally { if (muted) vol.SetMute(false, IntPtr.Zero); ac.Stop(); Marshal.FreeCoTaskMem(f); }
  }
}
