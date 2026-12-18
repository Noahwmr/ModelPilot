# Small layered WPF rig. The atlas and animation samples use the same coordinates
# as Pilot-Reactive.kra. Only a normalized direction is needed from the cursor.
function New-PilotLayer([string]$name, $parent) {
    $p = $rig.parts.$name
    $rect = [Windows.Int32Rect]::new($p[4],$p[5],$p[6],$p[7])
    $bitmap = [Windows.Media.Imaging.CroppedBitmap]::new($sheet,$rect)
    $bitmap.Freeze()
    $layer = [Windows.Controls.Image]::new()
    $layer.Source=$bitmap
    $layer.Stretch='Fill'
    $layer.Width=$p[2]
    $layer.Height=$p[3]
    [Windows.Controls.Canvas]::SetLeft($layer,$p[0])
    [Windows.Controls.Canvas]::SetTop($layer,$p[1])
    [void]$parent.Children.Add($layer)
    $layer
}

function New-PilotGroup($parent) {
    $group=[Windows.Controls.Canvas]::new()
    $group.Width=1145
    $group.Height=1130
    [void]$parent.Children.Add($group)
    $group
}

function New-PilotStrand($name, $parent, $x, $y, [double]$frequency, [double]$damping, [double]$gain) {
    $layer=New-PilotLayer $name $parent
    $p=$rig.parts.$name
    $rot=[Windows.Media.RotateTransform]::new(0,($x-$p[0]),($y-$p[1]))
    $layer.RenderTransform=$rot
    @{rot=$rot; speed=0.0; freq=$frequency; damping=$damping; gain=$gain}
}

function New-PilotEye($side, $parent, $x, $y) {
    $lid=New-PilotLayer "Lid_$side" $parent
    $group=New-PilotGroup $parent
    $group.RenderTransform=[Windows.Media.ScaleTransform]::new(1,1,$x,$y)
    [void](New-PilotLayer "White_$side" $group)
    $mask=New-PilotGroup $group
    $mask.Clip=[Windows.Media.Geometry]::Parse($rig.clips.$side)
    $iris=New-PilotLayer "Iris_$side" $mask
    $iris.RenderTransformOrigin=[Windows.Point]::new(0.5,0.5)
    $pose=[Windows.Media.TransformGroup]::new()
    $pose.Children.Add([Windows.Media.ScaleTransform]::new(0.93,1.04))
    $offset=[Windows.Media.TranslateTransform]::new()
    $pose.Children.Add($offset)
    $iris.RenderTransform=$pose
    @{lid=$lid; offset=$offset; group=$group}
}

function Initialize-PilotPortrait {
    Add-Type -AssemblyName System.Windows.Forms
    $script:rig=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'pilot.json') -Raw | ConvertFrom-Json
    $sheet=[Windows.Media.Imaging.BitmapImage]::new([Uri](Join-Path $PSScriptRoot 'pilot.png'))
    $sheet.Freeze()
    $script:body=New-PilotGroup $pilot
    $body.RenderTransform=[Windows.Media.RotateTransform]::new(0,572,850)
    [void](New-PilotLayer Torso $body)
    $script:strands=@(
        New-PilotStrand 'Lock_R' $body 477 636 10.4 0.47 1.0
        New-PilotStrand 'Lock_L' $body 860 723 14.5 0.58 0.82
    )
    $head=New-PilotGroup $body
    $script:headTilt=[Windows.Media.RotateTransform]::new(0,580,511)
    $head.RenderTransform=$headTilt
    [void](New-PilotLayer Head $head)
    $script:strands+=New-PilotStrand Crown $head 496 66 16.8 0.4 -0.68
    $script:eyes=@(
        New-PilotEye L $head 667 398
        New-PilotEye R $head 481 432
    )
    $script:lip=New-PilotLayer Resting_lip $head
    $script:smile=New-PilotLayer Smile $head
    $smile.RenderTransform=[Windows.Media.ScaleTransform]::new(1,1,34,24)
    $script:spring=@{x=0.0;y=0.0;lean=0.0;anchor=0.0;age=0.0}
    Update-PilotPortrait 0 0 0 0
}

function Update-PilotPortrait([double]$dt,[double]$seconds,[double]$dx,[double]$dy) {
    $dt=[Math]::Clamp($dt,0.0,0.066)
    $spring.age+=$dt
    $frame=[int][Math]::Floor(30*$seconds)
    $m=$rig.motions
    if($script:pose -eq 'Complete' -and $frame -lt $m.done.Count) {
        $sample=$m.done[$frame]
    } elseif($script:pose -eq 'Running' -or $script:pose -eq 'Retrying') {
        $sample=$m.busy[$frame%$m.busy.Count]
    } else {
        $sample=$m.idle[$frame%$m.idle.Count]
    }
    # Bounded binocular gaze with a short easing interval. No pointer history.
    $len=[Math]::Sqrt(1+$dx*$dx+$dy*$dy)
    $alpha=1-[Math]::Exp(-22*$dt)
    $spring.x+=($dx/$len-$spring.x)*$alpha
    $spring.y+=($dy/$len-$spring.y)*$alpha
    $spring.lean+=($spring.x-$spring.lean)*(1-[Math]::Exp(-6*$dt))
    for($i=0;$i -lt 2;$i++){
        $eye=$eyes[$i]
        $eye.offset.X=11.4*$spring.x
        $eye.offset.Y=7.8*$spring.y
        $open=$sample[$i]
        $eye.group.RenderTransform.ScaleY=0.18+0.82*$open
        $eye.group.Opacity=[Math]::Min(1.0,2.1*$open)
        $eye.lid.Opacity=1-$eye.group.Opacity
    }
    $smile.Opacity=[Math]::Min(1.0,2.0*$sample[2])
    $smile.RenderTransform.ScaleY=0.19+0.81*$sample[2]
    $lip.Opacity=1-$smile.Opacity
    $pilot.RenderTransform.ScaleY=1+0.009*$sample[3]
    $sway=0.7*$sample[4]+0.62*$spring.lean
    $body.RenderTransform.Angle=$sway
    $headTilt.Angle=1.18*$spring.lean+0.14*$sample[4]
    # Impulse from a moving attachment point, then damped angular oscillation.
    # Integrate in short substeps, even after a delayed dispatcher tick.
    $anchor=$sway+2.25*$spring.lean
    $push=[Math]::Clamp(($anchor-$spring.anchor),-1.6,1.6)
    $spring.anchor=$anchor
    $count=[Math]::Max(1,[int][Math]::Ceiling($dt*120))
    $step=$dt/$count
    foreach($strand in $strands) {
        $a=$strand.rot.Angle
        $omega=$strand.freq
        $v=$strand.speed-16.0*$push*$strand.gain
        $target=$strand.gain*(0.66*[Math]::Sin(2.3*$spring.age)+0.4*$sample[3]-0.64*$anchor)
        for($k=0;$k -lt $count;$k++){
            $v+=($omega*$omega*($target-$a)-2*$strand.damping*$omega*$v)*$step
            $a+=$v*$step
        }
        $strand.speed=$v
        $strand.rot.Angle=[Math]::Clamp($a,-6.5,6.5)
    }
}

function Step-PilotPortrait {
    if(!$w.IsVisible -or !$w.Opacity -or $w.WindowState -eq 'Minimized'){return}
    $seconds=$clock.Elapsed.TotalSeconds
    $delta=$seconds-$script:previousTime
    $script:previousTime=$seconds
    $p=[Windows.Forms.Cursor]::Position
    $local=$pilot.PointFromScreen([Windows.Point]::new($p.X,$p.Y))
    Update-PilotPortrait $delta $seconds (($local.X-572)/820) (($local.Y-397)/1100)
}
