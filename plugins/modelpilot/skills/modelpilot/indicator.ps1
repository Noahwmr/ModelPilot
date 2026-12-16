param([string]$Folder,[int]$Owner)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName PresentationFramework
[xml]$layout=@"
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" Title="ModelPilot" Width="328" Height="128" WindowStyle="None" ResizeMode="NoResize" ShowActivated="False" ShowInTaskbar="True" Topmost="True" AllowsTransparency="True" Background="Transparent" FontFamily="Segoe UI">
<Border Background="#101929" BorderThickness="1" BorderBrush="#35455F" CornerRadius="14" Padding="18,12">
<StackPanel>
<DockPanel><TextBlock Name="CloseBtn" DockPanel.Dock="Right" Text="&#x2715;" Foreground="#A2B0CB" Cursor="Hand" Padding="8,0,0,0"/><TextBlock Name="Stage" Foreground="#62E6BC" FontWeight="SemiBold" FontSize="12"/></DockPanel>
<TextBlock Name="Model" Foreground="White" FontWeight="SemiBold" FontSize="22" Margin="0,5,0,1"/>
<TextBlock Name="Detail" Foreground="#B4C4DE" FontSize="13"/>
<Border Height="4" Background="#2A3952" CornerRadius="2" Margin="0,12,0,0"><Border Name="Bar" Background="#62E6BC" CornerRadius="2" HorizontalAlignment="Left"/></Border>
<UniformGrid Columns="4" Name="Picker" Visibility="Collapsed" Margin="0,10,0,0">
<UniformGrid.Resources><Style TargetType="Button"><Setter Property="Background" Value="#223752"/><Setter Property="Foreground" Value="White"/><Setter Property="BorderThickness" Value="0"/><Setter Property="Margin" Value="2"/><Setter Property="Height" Value="27"/><Setter Property="Cursor" Value="Hand"/></Style></UniformGrid.Resources>
<Button Content="Luna"/><Button Content="Sol"/><Button Content="Terra"/><Button Content="Astra"/>
</UniformGrid>
</StackPanel></Border></Window>
"@
$w=[Windows.Markup.XamlReader]::Load([System.Xml.XmlNodeReader]::new($layout))
$area=[Windows.SystemParameters]::WorkArea
$w.Left=$area.Right-350
$w.Top=$area.Bottom-152
$w.FindName('CloseBtn').Add_MouseLeftButtonDown({$_.Handled=$true;$w.Opacity=0;$w.IsHitTestVisible=$false;$w.ShowInTaskbar=$false})
$w.Add_MouseLeftButtonDown({if($_.LeftButton -eq 'Pressed'){$w.DragMove()}})
$picker=$w.FindName('Picker')
foreach($button in $picker.Children){
  $button.Add_Click({[Console]::WriteLine($this.Content.ToLowerInvariant())})
}
$timer=New-Object Windows.Threading.DispatcherTimer
$timer.Interval=[TimeSpan]::FromMilliseconds(200)
$timer.Add_Tick({
  try{
    $s=Get-Content -LiteralPath (Join-Path $Folder state.json) -Raw | ConvertFrom-Json
    if(!$s.model){return}
    if($s.live){
      if($picker.Visibility -ne 'Visible'){$w.Height=169;$w.Top=$area.Bottom-193;$picker.Visibility='Visible'}
      foreach($button in $picker.Children){
        $button.IsEnabled=$s.state -eq 'Running' -and !$s.model.EndsWith($button.Content.ToLowerInvariant())
        $button.Opacity=if($button.IsEnabled){1}else{0.55}
      }
    }
    $label=($s.model -replace '^gpt-','GPT-' -replace '-(astra|sol|terra|luna)$',' $1')
    $w.FindName('Model').Text=(Get-Culture).TextInfo.ToTitleCase($label)
    $w.FindName('Stage').Text='MODELPILOT    /    '+$s.state.ToUpperInvariant()
    $w.FindName('Detail').Text="Task $($s.index) of $($s.total)     |     $($s.effort) reasoning"
    $w.FindName('Bar').Width=288*$s.index/$s.total
    if($s.state -eq 'Stopped'){$w.FindName('Stage').Foreground='Salmon'}
    if($s.state -in 'Stopped','Complete' -and !$script:endAt){$script:endAt=(Get-Date).AddSeconds(6)}
  }catch{}
  if(($script:endAt -and (Get-Date) -ge $script:endAt) -or (!$script:endAt -and !(Get-Process -Id $Owner -ErrorAction SilentlyContinue))){$w.Close()}
})
$timer.Start()
try{[void]$w.ShowDialog()}finally{
 $timer.Stop()
 Remove-Item -LiteralPath (Join-Path $Folder state.json) -ErrorAction SilentlyContinue
 if(!(Get-ChildItem -LiteralPath $Folder -Force)){[IO.Directory]::Delete($Folder)}
}
