import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Lock } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import logo from "@/assets/s3 2.png";
import msxpertLogo from "@/assets/Msxpert.png";

const AuthenticatedAppSelector = () => {
  const { user, navigateSecurely } = useAuth();
  const { toast } = useToast();

  // Add no-scroll class to body on mount, remove on unmount
  useEffect(() => {
    document.body.classList.add('no-scroll');
    return () => {
      document.body.classList.remove('no-scroll');
    };
  }, []);

  const handleScholarFinderClick = () => {
    navigateSecurely('/scholarfinder');
  };

  const handleMSXpertClick = () => {
    if (!user?.msxpertAccess && user?.role !== 'ADMIN') {
      toast({
        title: 'Access Denied',
        description: 'You do not have permission to access MSXpert. Please contact an administrator.',
        variant: 'destructive',
      });
      return;
    }
    
    navigateSecurely('/msxpert/app');
  };

  const canAccessMSXpert = user?.msxpertAccess || user?.role === 'ADMIN';

  return (
    <div className="h-screen overflow-hidden bg-gradient-to-br from-background to-academic-light flex items-center justify-center p-4 pt-20">
      <div className="w-full max-w-4xl overflow-y-auto max-h-[calc(100vh-8rem)]">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">Application Portal</h1>
          <p className="text-lg text-muted-foreground">Choose your application to continue</p>
        </div>

        {/* Application Cards */}
        <div className="grid md:grid-cols-2 gap-8">
          {/* ScholarFinder Card */}
          <Card className="hover:shadow-lg transition-shadow cursor-pointer" onClick={handleScholarFinderClick}>
            <CardHeader className="text-center pb-4">
              <div className="mx-auto mb-4 p-3 bg-primary/10 rounded-full w-fit">
                <img src={logo} alt="ScholarFinder Logo" className="w-8 h-8 object-contain" />
              </div>
              <CardTitle className="text-2xl">ScholarFinder</CardTitle>
              <CardDescription className="text-base">
                Academic manuscript and scholar matching platform
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Button size="lg" className="w-full">
                Access ScholarFinder
              </Button>
            </CardContent>
          </Card>

          {/* MSXpert Card */}
          <Card className={`hover:shadow-lg transition-shadow ${canAccessMSXpert ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`} 
                onClick={handleMSXpertClick}>
            <CardHeader className="text-center pb-4">
              <div className={`mx-auto mb-4 p-3 rounded-full w-fit ${
                canAccessMSXpert ? 'bg-secondary/10' : 'bg-gray-100'
              }`}>
                {canAccessMSXpert ? (
                  <img src={msxpertLogo} alt="MSXpert Logo" className="w-8 h-8 object-contain" />
                ) : (
                  <Lock className="w-8 h-8 text-gray-400" />
                )}
              </div>
              <CardTitle className="text-2xl flex items-center justify-center space-x-2">
                <span>MSXpert</span>
                {!canAccessMSXpert && <Lock className="w-5 h-5 text-gray-400" />}
              </CardTitle>
              <CardDescription className="text-base">
                {canAccessMSXpert 
                  ? 'Expert management and consultation platform'
                  : 'Access restricted - Contact administrator'
                }
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Button 
                size="lg" 
                className="w-full" 
                disabled={!canAccessMSXpert}
                variant={canAccessMSXpert ? "default" : "secondary"}
              >
                {canAccessMSXpert ? 'Access MSXpert' : 'Access Restricted'}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Access Info */}
        <div className="text-center mt-8">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 max-w-2xl mx-auto">
            <h3 className="text-sm font-medium text-blue-900 mb-2">Access Information</h3>
            <div className="text-xs text-blue-700 space-y-1">
              <p>• ScholarFinder: Available to all authenticated users</p>
              <p>• MSXpert: {canAccessMSXpert 
                ? 'You have access to MSXpert' 
                : 'Restricted access - Contact your administrator to request MSXpert access'
              }</p>
              {user?.role === 'ADMIN' && (
                <p className="text-green-700 font-medium">• Admin: You have access to all applications</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthenticatedAppSelector;