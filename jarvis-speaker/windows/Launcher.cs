// Small Windows front for the app: starts the sound server hidden, shows a tray icon and the window.
using System; using System.Diagnostics; using System.Drawing; using System.IO; using System.Net; using System.Threading; using System.Windows.Forms;
static class Launcher {
  static Process server; static NotifyIcon tray; static string dir = AppDomain.CurrentDomain.BaseDirectory, data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "JARVIS Speaker");
  const string Url = "http://localhost:8090/player";
  static void Open() {
    foreach (string root in new[] { Environment.GetEnvironmentVariable("ProgramFiles(x86)"), Environment.GetEnvironmentVariable("ProgramFiles") }) foreach (string b in new[] { @"Microsoft\Edge\Application\msedge.exe", @"Google\Chrome\Application\chrome.exe" }) { string p = Path.Combine(root ?? "", b); if (File.Exists(p)) { Process.Start(new ProcessStartInfo(p, "--app=" + Url + " --user-data-dir=\"" + Path.Combine(data, "window") + "\" --no-first-run --no-default-browser-check --window-size=940,860") { UseShellExecute = false }); return; } }
    Process.Start(new ProcessStartInfo(Url) { UseShellExecute = true });
  }
  static bool Up() { try { var r = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:8090/api/pc"); r.Timeout = 800; r.Proxy = null; using (r.GetResponse()) return true; } catch { return false; } }
  static void Quit() { try { server.StandardInput.Close(); if (!server.WaitForExit(2500)) server.Kill(); } catch { } }
  [STAThread] static void Main(string[] a) {
    bool first; using (var m = new Mutex(true, "JarvisSpeakerApp", out first)) {
      if (!first) { Open(); return; }
      Directory.CreateDirectory(data); Application.EnableVisualStyles();
      var s = new ProcessStartInfo(Path.Combine(dir, "JarvisSpeakerServer.exe"), "server.js") { WorkingDirectory = dir, UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true };
      s.EnvironmentVariables["JSPK_LAUNCHER"] = "1"; s.EnvironmentVariables["JSPK_DATA"] = data; server = Process.Start(s);
      for (int i = 0; i < 40 && !server.HasExited && !Up(); i++) Thread.Sleep(250);
      if (server.HasExited) { MessageBox.Show(server.ExitCode == 3 ? "An older JARVIS Speaker is still open. Close its black window, then open this again." : "JARVIS Speaker could not start. Details are in " + Path.Combine(data, "log.txt"), "JARVIS Speaker"); return; }
      tray = new NotifyIcon { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath), Text = "JARVIS Speaker", Visible = true }; var menu = new ContextMenuStrip(); menu.Items.Add("Open", null, delegate { Open(); }); menu.Items.Add("Turn off", null, delegate { tray.Visible = false; Quit(); Environment.Exit(0); }); tray.ContextMenuStrip = menu; tray.DoubleClick += delegate { Open(); };
      server.EnableRaisingEvents = true; server.Exited += delegate { try { tray.Visible = false; } catch { } Environment.Exit(0); }; if (server.HasExited) return;
      if (Array.IndexOf(a, "--quiet") < 0) Open(); Application.Run(); tray.Visible = false; Quit();
    } } }
