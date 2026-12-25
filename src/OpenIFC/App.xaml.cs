using System.Windows;

namespace OpenIFC;

public partial class App : Application
{
    // Each double click on an .ifc starts its own window; the files come as arguments.
    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);
        new MainWindow(e.Args).Show();
    }
}
