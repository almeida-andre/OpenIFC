using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Media;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace OpenIFC;

/// <summary>The window around the page in <c>web/</c>: it finds the files, the page does everything else.</summary>
public partial class MainWindow : Window
{
    // ".example" never exists on the internet, so nothing here can reach the network
    private const string Host = "openifc.example";

    private const string Credit = "https://thatopen.com"; // the only link in the page; it opens in the user's browser

    private readonly string[] _files;
    private readonly Dictionary<string, string> _hosts = new(StringComparer.OrdinalIgnoreCase); // folder -> address

    public MainWindow(string[] files)
    {
        InitializeComponent();
        _files = files;
        Width = SystemParameters.WorkArea.Width * 0.86;
        Height = SystemParameters.WorkArea.Height * 0.88;
        SetTheme("light");
        // a maximized window goes past the edges of the screen by the size of its border
        StateChanged += (_, _) => Frame.Margin = new Thickness(WindowState == WindowState.Maximized ? 7 : 0);
        Loaded += async (_, _) => await StartAsync();
    }

    private async Task StartAsync()
    {
        try
        {
            var data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "OpenIFC", "WebView2");
            await Web.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null, data));
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(this, CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "pt"
                ? "O OpenIFC precisa do WebView2, da Microsoft, que não está neste computador.\n\nInstale o \"WebView2 Runtime\" pelo site da Microsoft e abra de novo."
                : "OpenIFC needs Microsoft WebView2, which is not on this computer.\n\nInstall the \"WebView2 Runtime\" from Microsoft's site and open it again.", "OpenIFC");
            Close();
            return;
        }

        var core = Web.CoreWebView2;
        var s = core.Settings;
        s.IsNonClientRegionSupportEnabled = true; // the page's title moves the window
        s.AreBrowserAcceleratorKeysEnabled = s.AreDefaultContextMenusEnabled = s.IsStatusBarEnabled = false;
        s.IsZoomControlEnabled = s.IsPinchZoomEnabled = s.IsSwipeNavigationEnabled = false;
        s.AreDevToolsEnabled = Debugger.IsAttached;
        core.SetVirtualHostNameToFolderMapping(Host, Path.Combine(AppContext.BaseDirectory, "web"), CoreWebView2HostResourceAccessKind.DenyCors);
        core.NavigationStarting += (_, e) => e.Cancel = !e.Uri.StartsWith($"https://{Host}/", StringComparison.Ordinal);
        core.NewWindowRequested += (_, e) => { e.Handled = true; if (e.Uri.TrimEnd('/') == Credit) Process.Start(new ProcessStartInfo(Credit) { UseShellExecute = true }); };
        core.WebMessageReceived += OnMessage;
        core.Navigate($"https://{Host}/index.html");
    }

    private void OnMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        using var json = JsonDocument.Parse(e.WebMessageAsJson);
        var m = json.RootElement;
        if (m.ValueKind == JsonValueKind.Object)
        {
            if (m.TryGetProperty("open", out var open)) Open(open.EnumerateArray().Select(x => x.GetString()!));
            if (m.TryGetProperty("title", out var title)) Title = title.GetString() is { Length: > 0 } t ? $"{t} - OpenIFC" : "OpenIFC";
            if (m.TryGetProperty("theme", out var theme)) SetTheme(theme.GetString()!);
            return;
        }

        switch (m.GetString())
        {
            case "ready": Open(_files); break;
            case "browse": Browse(); break;
            case "drop": Open(e.AdditionalObjects.OfType<CoreWebView2File>().Select(f => f.Path)); break;
            case "min": WindowState = WindowState.Minimized; break;
            case "max": WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized; break;
            case "close": Close(); break;
        }
    }

    private void Browse()
    {
        var dialog = new OpenFileDialog { Filter = "IFC (*.ifc)|*.ifc", Multiselect = true };
        if (dialog.ShowDialog(this) == true) Open(dialog.FileNames);
    }

    /// <summary>Tells the page which files to open and at which address it can read them.</summary>
    private void Open(IEnumerable<string> paths)
    {
        var found = new List<object>();
        foreach (var file in paths.Select(p => new FileInfo(p)))
        {
            if (!file.Exists) { Send(new { missing = file.FullName }); continue; }
            found.Add(new { name = file.Name, path = file.FullName, size = file.Length, time = new DateTimeOffset(file.LastWriteTimeUtc).ToUnixTimeMilliseconds(), source = $"https://{HostOf(file.DirectoryName!)}/{Uri.EscapeDataString(file.Name)}" });
        }

        if (found.Count > 0) Send(new { open = found });
    }

    private string HostOf(string folder)
    {
        if (_hosts.TryGetValue(folder, out var host)) return host;
        host = _hosts[folder] = $"f{_hosts.Count}.{Host}";
        Web.CoreWebView2.SetVirtualHostNameToFolderMapping(host, folder, CoreWebView2HostResourceAccessKind.Allow);
        return host;
    }

    private void Send(object message) => Web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(message));

    // the same gradient as the page, so the resize margin does not show
    private void SetTheme(string theme)
    {
        var (top, bottom) = theme == "dark" ? ("#47474E", "#2B2B30") : ("#FDFDFD", "#E9E9EC");
        Color C(string hex) => (Color)ColorConverter.ConvertFromString(hex);
        Background = new LinearGradientBrush(C(top), C(bottom), 90);
        Web.DefaultBackgroundColor = System.Drawing.ColorTranslator.FromHtml(top);
    }
}
